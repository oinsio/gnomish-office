import { join } from "node:path";
import { describe, expect, onTestFinished, test } from "vitest";
import { createGitClone } from "../../../tests/fixtures/git-clone.ts";
import { withoutComputerSettings } from "../../../tests/fixtures/git-settings.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { writtenState, writtenTask } from "../../../tests/fixtures/written-documents.ts";
import { createGitStart, hasRepository, type StartGit } from "../git/git-run.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { createDocumentsSource } from "../task-documents/documents-source.ts";
import { createTaskLawSource } from "./task-law-source.ts";
import { createTaskRunsSource } from "./task-runs-source.ts";

const taskId = "github:anna/bakery#170";
const own = "refs/heads/gnomish/github-anna-bakery-170";
const copy = "refs/remotes/origin/gnomish/github-anna-bakery-170";
const law = (purpose: string) => new Map([[".gnomish/stage.yaml", purpose]]);
const documents = (task: Record<string, unknown>) =>
  new Map([
    [".gnomish-task/task.json", JSON.stringify(writtenTask(taskId, task))],
    [".gnomish-task/state.json", JSON.stringify(writtenState([]))],
  ]);

function openFolder() {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  return folder.path;
}

const startGit = createGitStart({ ...process.env, ...withoutComputerSettings });

async function readLaw(clone: string) {
  const { readRuns } = createTaskRunsSource(startGit);
  const { findTip } = createDocumentsSource({ startGit, hasRepository, readRuns });
  const source = createTaskLawSource(startGit);
  const about = { clone, taskId };
  const tip = await findTip(about);
  if (isTrouble(tip)) throw new Error(`Ветка задачи не найдена: ${tip.reason}`);
  return source.read(about, tip);
}

/** Клон, в котором базовая ветка `main` дважды скачана настоящей командой `git fetch`. */
function openFetchedClone() {
  const folder = openFolder();
  const server = createGitClone(join(folder, "server"));
  const clone = createGitClone(join(folder, "bakery"));
  server.commitToLocal("main", law("Старый закон"));
  clone.fetchFrom(server.folder, "2026-12-28T09:00:00Z");
  const taken = clone.commitOf("main");
  server.commitToLocal("main", law("Новый закон"));
  clone.fetchFrom(server.folder, "2026-12-28T10:00:06Z");
  return { clone, taken, fresh: clone.commitOf("main") };
}

type WrittenRecord = [subject: string, at: string];

/** Ветка задачи с базой `main`, в которую фабрика сделала эти записи. */
function writeTaskBranch(
  clone: ReturnType<typeof createGitClone>,
  baseCommit: string,
  records: WrittenRecord[],
  ref = own,
) {
  const task = documents({ baseCommit, baseRef: "main", baseKind: "branch" });
  for (const [subject, at] of records) clone.addCommit(ref, task, at, subject);
}

describe("Коммит закона задачи в настоящем хранилище", () => {
  // Scenario: observation/task-law / Базовая ветка сдвинулась после взятия задачи
  test("Возврата не было: коммит из документа, хотя ветка уже на новом", async () => {
    const { clone, taken } = openFetchedClone();
    writeTaskBranch(clone, taken, [["gnomish: task started", "2026-12-28T09:10:00Z"]]);
    expect(await readLaw(clone.folder)).toEqual({
      law: { state: "known", commit: taken },
      isSettled: true,
    });
  });

  // Scenario: observation/task-law / Базовая ветка не сдвигалась
  test("Ветка задачи есть только копией с сервера: коммит из документа", async () => {
    const { clone, taken } = openFetchedClone();
    writeTaskBranch(clone, taken, [["gnomish: task started", "2026-12-28T09:10:00Z"]], copy);
    expect((await readLaw(clone.folder)).law).toEqual({ state: "known", commit: taken });
  });

  // Scenario: observation/task-law / Задача вернулась после сдвига ветки
  test("Ветку скачали через 6 секунд после возврата: коммит после скачивания", async () => {
    const { clone, taken, fresh } = openFetchedClone();
    writeTaskBranch(clone, taken, [
      ["gnomish: task started", "2026-12-28T09:10:00Z"],
      ["gnomish: task escalated", "2026-12-28T09:30:00Z"],
      ["gnomish: task resumed", "2026-12-28T10:00:00Z"],
      ["gnomish: round implement#1", "2026-12-28T10:10:00Z"],
    ]);
    expect(await readLaw(clone.folder)).toEqual({
      law: { state: "known", commit: fresh },
      isSettled: true,
    });
  });

  // Scenario: observation/task-law / После возврата ещё нет записи
  test("После возврата записи ещё нет: нынешний коммит ветки, и он ещё может смениться", async () => {
    const { clone, taken, fresh } = openFetchedClone();
    writeTaskBranch(clone, taken, [
      ["gnomish: task started", "2026-12-28T09:10:00Z"],
      ["gnomish: task resumed", "2026-12-28T10:00:00Z"],
    ]);
    expect(await readLaw(clone.folder)).toEqual({
      law: { state: "known", commit: fresh },
      isSettled: false,
    });
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Возврат был раньше самой старой записи истории", async () => {
    const { clone, taken } = openFetchedClone();
    writeTaskBranch(clone, taken, [
      ["gnomish: task resumed", "2026-12-28T08:00:00Z"],
      ["gnomish: round implement#1", "2026-12-28T08:10:00Z"],
    ]);
    expect((await readLaw(clone.folder)).law).toEqual({
      state: "unknown",
      reason: "historyTooShort",
    });
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Базовой ветки больше нет в клоне, возврат был", async () => {
    const { clone, taken } = openFetchedClone();
    writeTaskBranch(clone, taken, [
      ["gnomish: task resumed", "2026-12-28T10:00:00Z"],
      ["gnomish: round implement#1", "2026-12-28T10:10:00Z"],
    ]);
    clone.removeRef("refs/remotes/origin/main");
    expect((await readLaw(clone.folder)).law).toEqual({
      state: "unknown",
      reason: "historyTooShort",
    });
  });

  // Scenario: observation/task-law / Причина, по которой коммит закона неизвестен
  test("Документ задачи записан с ошибкой", async () => {
    const { clone } = openFetchedClone();
    clone.addCommit(own, new Map([[".gnomish-task/task.json", "{"]]));
    expect(await readLaw(clone.folder)).toEqual({
      law: { state: "unknown", reason: "documentsUnread" },
      isSettled: true,
    });
  });

  // Scenario: observation/task-law / Базой задачи служит коммит
  test("Коммита базы нет в клоне: коммит закона равен коммиту из документа", async () => {
    const { clone } = openFetchedClone();
    const absent = "e".repeat(40);
    const task = documents({ baseCommit: absent, baseRef: absent, baseKind: "commit" });
    clone.addCommit(own, task, "2026-12-28T10:00:00Z", "gnomish: task resumed");
    expect((await readLaw(clone.folder)).law).toEqual({ state: "known", commit: absent });
  });
});

describe("Подходы задачи в настоящем хранилище", () => {
  const isHistoryRead = (words: readonly string[]) => words.includes("--walk-reflogs");

  /** Подходы задачи и сколько раз ради них Git читал историю базовой ветки. */
  async function readRuns(clone: string, git: StartGit = startGit) {
    let historyReads = 0;
    const counting: StartGit = (request) => {
      if (isHistoryRead(request.words)) historyReads += 1;
      return git(request);
    };
    const source = createTaskRunsSource(counting);
    const { findTip } = createDocumentsSource({ startGit, hasRepository, ...source });
    const about = { clone, taskId };
    const tip = await findTip(about);
    if (isTrouble(tip)) throw new Error(`Ветка задачи не найдена: ${tip.reason}`);
    return { runs: await source.readRuns(about, tip), historyReads: () => historyReads };
  }

  // Scenario: observation/task-law / Три подхода задачи
  test("Взятие и возврат: у каждого подхода своё время начала, коммит и дата коммита", async () => {
    const { clone, taken, fresh } = openFetchedClone();
    writeTaskBranch(clone, taken, [
      ["gnomish: task started", "2026-12-28T09:10:00Z"],
      ["gnomish: task resumed", "2026-12-28T10:00:00Z"],
      ["gnomish: round implement#1", "2026-12-28T10:10:00Z"],
    ]);
    const { runs } = await readRuns(clone.folder);
    expect(runs).toEqual({
      state: "known",
      list: [
        {
          startedAt: "2026-12-28T09:10:00Z",
          law: { state: "known", commit: taken },
          committedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:]+Z$/),
        },
        {
          startedAt: "2026-12-28T10:00:00Z",
          law: { state: "known", commit: fresh },
          committedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:]+Z$/),
        },
      ],
    });
  });

  // Scenario: observation/task-law / Три подхода задачи
  test("20 возвратов: 21 подход, а история базовой ветки прочитана один раз", async () => {
    const { clone, taken } = openFetchedClone();
    const resumes = Array.from({ length: 20 }, (_, place): WrittenRecord[] => [
      ["gnomish: task resumed", `2026-12-28T11:${String(place * 2).padStart(2, "0")}:00Z`],
      ["gnomish: round implement#1", `2026-12-28T11:${String(place * 2 + 1).padStart(2, "0")}:00Z`],
    ]);
    writeTaskBranch(clone, taken, [
      ["gnomish: task started", "2026-12-28T09:10:00Z"],
      ...resumes.flat(),
    ]);
    const { runs, historyReads } = await readRuns(clone.folder);
    expect(runs.state === "known" && runs.list.length).toBe(21);
    expect(historyReads()).toBe(1);
  });

  // Scenario: observation/task-law / Ни карточка, ни окно этапа не открыты
  test("Возвратов не было: история базовой ветки не читается", async () => {
    const { clone, taken } = openFetchedClone();
    writeTaskBranch(clone, taken, [["gnomish: task started", "2026-12-28T09:10:00Z"]]);
    const { runs, historyReads } = await readRuns(clone.folder);
    expect(runs.state === "known" && runs.list.length).toBe(1);
    expect(historyReads()).toBe(0);
  });

  // Scenario: observation/task-law / Закон одного подхода неизвестен
  test("Базовой ветки больше нет в клоне: закон подхода после возврата неизвестен", async () => {
    const { clone, taken } = openFetchedClone();
    writeTaskBranch(clone, taken, [
      ["gnomish: task started", "2026-12-28T09:10:00Z"],
      ["gnomish: task resumed", "2026-12-28T10:00:00Z"],
      ["gnomish: round implement#1", "2026-12-28T10:10:00Z"],
    ]);
    clone.removeRef("refs/remotes/origin/main");
    const { runs } = await readRuns(clone.folder);
    expect(runs.state === "known" && runs.list.map(({ law }) => law)).toEqual([
      { state: "known", commit: taken },
      { state: "unknown", reason: "historyTooShort" },
    ]);
  });

  // Scenario: ui/task-card / Подходы узнать не удалось
  test("Git отказал при чтении истории базовой ветки: подходы неизвестны", async () => {
    const { clone, taken } = openFetchedClone();
    writeTaskBranch(clone, taken, [
      ["gnomish: task started", "2026-12-28T09:10:00Z"],
      ["gnomish: task resumed", "2026-12-28T10:00:00Z"],
    ]);
    const refusing: StartGit = (request) =>
      isHistoryRead(request.words)
        ? {
            run: Promise.resolve({ end: "exited", code: 128, output: "", errors: "fatal: сбой" }),
            stop: async () => undefined,
          }
        : startGit(request);
    expect((await readRuns(clone.folder, refusing)).runs).toEqual({ state: "unknown" });
  });

  // Scenario: observation/task-law / Три подхода задачи
  test("Документ задачи не называет базу: подходов нет", async () => {
    const { clone } = openFetchedClone();
    clone.addCommit(own, documents({}), "2026-12-28T09:10:00Z", "gnomish: task started");
    expect((await readRuns(clone.folder)).runs).toEqual({ state: "known", list: [] });
  });
});
