import { join } from "node:path";
import { describe, expect, onTestFinished, test } from "vitest";
import { createGitClone } from "../../../tests/fixtures/git-clone.ts";
import { withoutComputerSettings } from "../../../tests/fixtures/git-settings.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import {
  writtenAttempt,
  writtenState,
  writtenTask,
} from "../../../tests/fixtures/written-documents.ts";
import { createGitStart, type GitRequest, hasRepository, type StartGit } from "../git/git-run.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { createTaskRunsSource } from "../task-law/task-runs-source.ts";
import { createDocumentsSource } from "./documents-source.ts";

const taskId = "github:anna/bakery#170";
const own = "refs/heads/gnomish/github-anna-bakery-170";
const copy = "refs/remotes/origin/gnomish/github-anna-bakery-170";

const task = (changed: Record<string, unknown> = {}) =>
  JSON.stringify(writtenTask(taskId, changed));
const state = (...attempts: [stage: string, round: number, result?: string][]) =>
  JSON.stringify(
    writtenState(
      attempts.map(([stage, round, result = "passed"]) =>
        writtenAttempt(taskId, stage, round, { result }),
      ),
    ),
  );
const documents = (files: Record<string, string>) =>
  new Map(Object.entries(files).map(([name, text]) => [`.gnomish-task/${name}`, text]));
const both = (stateText = state(), taskText = task()) =>
  documents({ "task.json": taskText, "state.json": stateText });

/** Клон с настоящим хранилищем Git. */
function openClone() {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  return createGitClone(join(folder.path, "bakery"));
}

const realGit = createGitStart({ ...process.env, ...withoutComputerSettings });

async function read(clone: string, id = taskId, startGit: StartGit = realGit) {
  const { readRuns } = createTaskRunsSource(startGit);
  const source = createDocumentsSource({ startGit, hasRepository, readRuns });
  const about = { clone, taskId: id };
  const tip = await source.findTip(about);
  return isTrouble(tip) ? tip : source.read(about, tip);
}

/** Что прочитано из ветки, коротко: название задачи и попытки. */
async function readShort(clone: string) {
  const known = await read(clone);
  if (isTrouble(known)) return known;
  const { origin, task: about, attempts } = known;
  return {
    origin,
    title: about.state === "known" ? about.record.title : about.trouble,
    attempts:
      attempts.state === "known"
        ? attempts.list.map(({ stage, attempt, result }) => `${stage} ${attempt} ${result}`)
        : attempts.trouble,
    isPartial: attempts.state === "known" && attempts.isPartial,
  };
}

describe("Откуда берутся документы задачи", () => {
  // Scenario: observation/task-documents / Документы читаются из ветки задачи
  test("В рабочей папке лежит другой документ: прочитано название из коммита", async () => {
    const clone = openClone();
    clone.addCommit(own, both(state(), task({ title: "Из коммита" })));
    clone.writeFiles(both(state(), task({ title: "Из папки" })));
    expect(await readShort(clone.folder)).toMatchObject({ origin: "own", title: "Из коммита" });
  });

  // Scenario: observation/task-documents / Есть и своя ветка, и копия
  test("Своя ветка старше копии: прочитана своя", async () => {
    const clone = openClone();
    clone.addCommit(own, both(state(), task({ title: "Своя" })), "2026-12-01T00:00:00Z");
    clone.addCommit(copy, both(state(), task({ title: "Копия" })), "2026-12-20T00:00:00Z");
    expect(await read(clone.folder)).toMatchObject({
      origin: "own",
      committedAt: "2026-12-01T00:00:00Z",
      task: { record: { title: "Своя" } },
    });
  });

  // Scenario: observation/task-documents / Есть только копия с сервера
  test.each([
    ["копия с другого сервера", "refs/remotes/backup/gnomish/github-anna-bakery-170"],
    ["метка с тем же названием", "refs/tags/gnomish/github-anna-bakery-170"],
  ])("В клоне есть только %s: ветки задачи нет", async (_case, ref) => {
    const clone = openClone();
    clone.addCommit(ref, both());
    expect(await read(clone.folder)).toEqual({ reason: "branchMissing" });
  });
});

describe("Прежние записи состояния", () => {
  // Scenario: observation/task-documents / Попытки прошлого этапа
  test("В ветке одна запись состояния", async () => {
    const clone = openClone();
    clone.addCommit(own, both(state(["specify", 0])));
    expect(await readShort(clone.folder)).toMatchObject({ attempts: ["specify 0 passed"] });
  });

  // Scenario: observation/task-documents / Попытки прошлого этапа
  test("Коммиты, которые не меняли документ состояния, не читаются", async () => {
    const clone = openClone();
    const files = both(state(["specify", 0]));
    clone.addCommit(own, files);
    clone.addCommit(own, new Map([...files, ["src/list.ts", "1"]]));
    clone.addCommit(own, new Map([...files, ["src/list.ts", "2"]]));
    const asked: string[] = [];
    const startGit = (request: GitRequest) => {
      asked.push(...request.input.split("\n").filter((line) => line.endsWith("state.json")));
      return realGit(request);
    };
    await read(clone.folder, taskId, startGit);
    expect(asked).toHaveLength(1);
  });

  // Scenario: observation/task-documents / Попытки прошлого этапа
  test("Последний коммит убрал документы: в ветке нет документов", async () => {
    const clone = openClone();
    clone.addCommit(own, both(state(["specify", 0])));
    clone.addCommit(own, new Map([["README.md", "Пекарня"]]));
    expect(await read(clone.folder)).toEqual({ reason: "noDocuments" });
  });

  // Scenario: observation/task-documents / Попытки прошлого этапа
  test("В истории есть записи другой задачи, уже доставленной: они не читаются", async () => {
    const clone = openClone();
    clone.addCommit(own, both(state(["specify", 5, "qualityFailure"])));
    clone.addCommit(own, new Map([["README.md", "Пекарня"]]));
    clone.addCommit(own, both(state(["implement", 0])));
    expect(await readShort(clone.folder)).toMatchObject({
      attempts: ["implement 0 passed"],
      isPartial: false,
    });
  });

  // Scenario: observation/task-documents / Одна прежняя запись испорчена
  test.each([
    ["испорчены все прежние записи", "{"],
    ["прежняя запись в формате 2", JSON.stringify({ version: 2, attempts: [] })],
  ])("%s: известны попытки из последней", async (_case, damaged) => {
    const clone = openClone();
    clone.addCommit(own, both(damaged));
    clone.addCommit(own, both(`${damaged} `));
    clone.addCommit(own, both(state(["implement", 0])));
    expect(await readShort(clone.folder)).toMatchObject({
      attempts: ["implement 0 passed"],
      isPartial: true,
    });
  });

  // Scenario: observation/task-documents / Одна прежняя запись испорчена
  test("Последняя запись испорчена: попыток нет, а документ задачи известен", async () => {
    const clone = openClone();
    clone.addCommit(own, both(state(["implement", 0])));
    clone.addCommit(own, both("{"));
    expect(await readShort(clone.folder)).toMatchObject({
      title: "Задача",
      attempts: { reason: "brokenDocument", document: "state.json" },
    });
  });
});

describe("Документы прочитать не удалось", () => {
  // Scenario: observation/task-documents / Клон не выбран
  test("По пути клона нет хранилища Git", async () => {
    const clone = openClone();
    clone.removeRepository();
    expect(await read(clone.folder)).toEqual({ reason: "noRepository", path: clone.folder });
  });

  // Scenario: observation/task-documents / Фабрика убрала документы перед доставкой
  test("В ветке есть только документ задачи", async () => {
    const clone = openClone();
    clone.addCommit(own, documents({ "task.json": task() }));
    expect(await readShort(clone.folder)).toMatchObject({
      title: "Задача",
      attempts: { reason: "brokenDocument", document: "state.json" },
    });
  });

  // Scenario: observation/task-documents / Ветки задачи нет
  test("В ветке с тем же названием лежат документы другой задачи", async () => {
    const clone = openClone();
    clone.addCommit(own, both(state(), JSON.stringify(writtenTask("github:anna-bakery/170"))));
    expect(await read(clone.folder)).toEqual({ reason: "noDocuments" });
  });

  // Scenario: observation/task-documents / Из идентификатора не получается название ветки
  test.each(["", "..", "###", "a.lock"])("Идентификатор %j: Git не запускается", async (id) => {
    const clone = openClone();
    const asked: GitRequest[] = [];
    const startGit = (request: GitRequest) => {
      asked.push(request);
      return realGit(request);
    };
    expect(await read(clone.folder, id, startGit)).toEqual({ reason: "branchMissing" });
    expect(asked).toEqual([]);
  });

  const message = "m".repeat(501);
  const errors = `${message}\nвторая\nтретья`;

  // Scenario: observation/task-documents / Git завершился с ошибкой при чтении документов
  test("Git отказал: названы первые 500 знаков первой строки", async () => {
    const startGit: StartGit = () => ({
      run: Promise.resolve({ end: "exited", code: 128, output: "", errors }),
      stop: async () => undefined,
    });
    expect(await read(openClone().folder, taskId, startGit)).toEqual({
      reason: "gitFailed",
      message: "m".repeat(500),
    });
  });

  // Scenario: observation/task-documents / Git завершился с ошибкой при чтении документов
  test("На компьютере нет программы git", async () => {
    const startGit: StartGit = () => ({
      run: Promise.resolve({ end: "missing" }),
      stop: async () => undefined,
    });
    expect(await read(openClone().folder, taskId, startGit)).toEqual({ reason: "gitMissing" });
  });

  // Scenario: observation/task-documents / Git не отвечает при чтении документов
  test.each([2, 3])("Отказал запуск %i: документы неизвестны целиком", async (failing) => {
    const clone = openClone();
    clone.addCommit(own, both(state(["specify", 0])));
    let count = 0;
    const startGit: StartGit = (request) => {
      count += 1;
      if (count !== failing) return realGit(request);
      return {
        run: Promise.resolve({ end: "exited", code: 128, output: "", errors: "fatal: сбой" }),
        stop: async () => undefined,
      };
    };
    expect(await read(clone.folder, taskId, startGit)).toEqual({
      reason: "gitFailed",
      message: "fatal: сбой",
    });
  });
});
