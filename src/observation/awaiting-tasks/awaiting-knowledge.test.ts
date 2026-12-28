import { expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import type { AskingTrouble, AwaitingKnowledge, FactoryExecutable } from "../contract.ts";
import { afterAnswer, findTarget, nothingKnown } from "./awaiting-knowledge.ts";

const clone = "/Users/anna/code/bakery";
const path = `${clone}/gnomish`;

const executable = (changed: Partial<FactoryExecutable> = {}): FactoryExecutable => ({
  clones: [clone],
  clone,
  path: "gnomish",
  location: { path, presence: "found" },
  ...changed,
});

// Scenario: observation/awaiting-tasks / Клон не выбран
// Scenario: observation/awaiting-tasks / У проекта нет клонов для исполняемого файла
// Scenario: observation/awaiting-tasks / Исполняемого файла нет по пути
test.each([
  ["клонов нет", { clones: [], clone: null, location: null }, { reason: "noClones" }],
  [
    "клон не выбран",
    { clones: [clone, "/b"], clone: null, location: null },
    { reason: "cloneNotChosen" },
  ],
  [
    "клон не выбран, а файл по полному пути есть",
    { clones: [clone, "/b"], clone: null },
    { reason: "cloneNotChosen" },
  ],
  [
    "файла нет",
    { location: { path, presence: "missing" as const } },
    { reason: "executableMissing", path },
  ],
  [
    "файл нельзя запускать",
    { location: { path, presence: "notRunnable" as const } },
    { reason: "executableNotRunnable", path },
  ],
  ["всё на месте", {}, { clone, executable: path }],
])("Кого спрашивать: %s", (_case, changed, target) => {
  expect(findTarget(executable(changed))).toEqual(target);
});

const now = Temporal.Instant.from("2026-01-15T14:05:00Z");
const before = "2026-01-15T14:00:00Z";
const list = (...numbers: string[]) => ({
  tasks: numbers.map((taskNumber) => ({
    taskId: `t#${taskNumber}`,
    taskNumber,
    title: "",
    stopReason: null,
  })),
  mayBeIncomplete: false,
});
const silent: AskingTrouble = { reason: "silent" };
const unclear: AskingTrouble = { reason: "unclear" };

const known: AwaitingKnowledge = { state: "known", list: list("155"), receivedAt: before };
const outdated: AwaitingKnowledge = { ...known, state: "outdated", trouble: unclear };
const failed: AwaitingKnowledge = { state: "unknown", trouble: unclear };

// Scenario: observation/awaiting-tasks / Исполняемый файл снова ответила
test.each([nothingKnown, known, outdated, failed])(
  "Исполняемый файл снова ответила: что бы ни было известно раньше, действует новый список",
  (previous) => {
    expect(afterAnswer(previous, list(), now)).toEqual({
      state: "known",
      list: list(),
      receivedAt: "2026-01-15T14:05:00Z",
    });
  },
);

// Scenario: observation/awaiting-tasks / Трекер стал недоступен
test.each([known, outdated])(
  "Трекер стал недоступен: прежний список остаётся, а причина от последнего отказа",
  (previous) => {
    expect(afterAnswer(previous, silent, now)).toEqual({
      state: "outdated",
      list: list("155"),
      receivedAt: before,
      trouble: silent,
    });
  },
);

test.each([nothingKnown, failed])("Отказ без прежнего списка: задачи неизвестны", (previous) => {
  expect(afterAnswer(previous, silent, now)).toEqual({ state: "unknown", trouble: silent });
});
