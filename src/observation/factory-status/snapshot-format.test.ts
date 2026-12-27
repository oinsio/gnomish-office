import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import { translateSnapshot } from "./snapshot-format.ts";

const sample = (name: string) =>
  readFileSync(`tests/fixtures/factory-files/${name}-snapshot.json`, "utf8");

/** Верный снимок, в котором испорчено что-то одно. */
const changed = (part: Record<string, unknown>) =>
  JSON.stringify({ ...JSON.parse(sample("running")), ...part });

const damaged = { status: "unknown", reason: "unreadable" };

// Scenario: observation/factory-status / Фабрика сообщила своё состояние
test("Фабрика сообщила своё состояние: образцы настоящей фабрики", () => {
  expect(translateSnapshot(sample("running"))).toEqual({
    recorded: "running",
    writtenAt: Temporal.Instant.from("2026-12-24T20:02:53.453725Z"),
    intervalSeconds: 30,
    tasksInProgress: [],
    slotCount: 1,
  });
  expect(translateSnapshot(sample("stopped"))).toMatchObject({ recorded: "stopped" });
});

const withSlots = (slots: unknown) => translateSnapshot(changed({ slots }));
const entry = (taskId: string, stage: string) => ({ taskId, stage, attempt: 2 });

// Scenario: observation/tasks-in-progress / Фабрика ведёт две задачи
test.each([
  ["github:anna/bakery#155", "155"],
  ["PROJ-7", "PROJ-7"],
  ["github:a/b#c#12", "12"],
])("Номер задачи %s: %s", (taskId, taskNumber) => {
  expect(withSlots({ capacity: 3, entries: [entry(taskId, "implement")] })).toMatchObject({
    tasksInProgress: [{ taskNumber, stage: "implement" }],
    slotCount: 3,
  });
});

// Scenario: observation/tasks-in-progress / Фабрика ведёт две задачи
test("Одна задача названа в снимке дважды: верна последняя запись", () => {
  const entries = [entry("x#155", "implement"), entry("x#7", "review"), entry("x#155", "deliver")];
  expect(withSlots({ capacity: 3, entries })).toMatchObject({
    tasksInProgress: [
      { taskNumber: "155", stage: "deliver" },
      { taskNumber: "7", stage: "review" },
    ],
  });
});

// Scenario: observation/tasks-in-progress / Снимок называет попытку
// Scenario: observation/tasks-in-progress / Попытка в снимке не названа
test.each([
  [2, 2],
  [0, 0],
  [undefined, 0],
  [-1, 0],
  [1.5, 0],
  ["3", 0],
])("Попытка в снимке %j: приложение знает %i", (written, attempt) => {
  const entries = [{ ...entry("x#155", "implement"), attempt: written }];
  expect(withSlots({ capacity: 1, entries })).toMatchObject({
    tasksInProgress: [{ taskNumber: "155", attempt }],
  });
});

// Scenario: observation/tasks-in-progress / Места названы в снимке
// Scenario: observation/tasks-in-progress / Число мест в снимке не названо
test.each([
  [0, 0],
  [7, 7],
  [-1, null],
  [1.5, null],
  ["2", null],
  [undefined, null],
])("Мест для задач в снимке %j: приложение знает %j", (capacity, slotCount) => {
  const entries = [entry("x#155", "implement")];
  expect(withSlots({ capacity, entries })).toMatchObject({
    tasksInProgress: [{ taskNumber: "155", stage: "implement" }],
    slotCount,
  });
});

// Scenario: observation/tasks-in-progress / В снимке нет раздела о задачах
test("В снимке нет раздела о задачах: состояние всё равно известно", () => {
  expect(withSlots(undefined)).toMatchObject({
    recorded: "running",
    tasksInProgress: null,
    slotCount: null,
  });
});

// Scenario: observation/tasks-in-progress / В снимке нет раздела о задачах
// Scenario: observation/tasks-in-progress / У задачи в снимке не назван этап
test.each([
  ["список записан не списком", "implement"],
  ["списка нет", undefined],
  ["не назван этап", [entry("x#7", "review"), { taskId: "x#155" }]],
  ["не назван идентификатор", [entry("x#7", "review"), { stage: "implement" }]],
  ["этап записан пустой строкой", [entry("x#7", "review"), entry("x#155", "")]],
])("Задачи в работе неизвестны целиком: %s", (_case, entries) => {
  expect(withSlots({ capacity: 2, entries })).toMatchObject({
    recorded: "running",
    tasksInProgress: null,
    slotCount: 2,
  });
});

// Scenario: observation/factory-status / Снимок повреждён
// Scenario: observation/factory-status / Промежуток назван в снимке
test.each([
  ["пустой файл", ""],
  ["половина файла", sample("running").slice(0, 200)],
  ["не JSON", "работает"],
  ["не запись", "5"],
  ["пустое значение", "null"],
  ["нет writtenAt", changed({ writtenAt: undefined })],
  ["нет intervalSeconds", changed({ intervalSeconds: undefined })],
  ["нет lifecycle.state", changed({ lifecycle: {} })],
  ["время не похоже на время", changed({ writtenAt: "вчера" })],
  ["версия не число", changed({ version: "1" })],
  ["промежуток 0", changed({ intervalSeconds: 0 })],
  ["промежуток отрицательный", changed({ intervalSeconds: -30 })],
  ["промежуток дробный", changed({ intervalSeconds: 0.5 })],
  ["промежуток не число", changed({ intervalSeconds: "30" })],
])("Снимок повреждён: %s", (_case, content) => {
  expect(translateSnapshot(content)).toEqual(damaged);
});

// Scenario: observation/factory-status / Незнакомый формат снимка
test.each([
  [2, "2"],
  [0, "0"],
  [undefined, null],
])("Незнакомый формат снимка: версия %j", (version, named) => {
  expect(translateSnapshot(changed({ version }))).toEqual({
    status: "unknown",
    reason: "unfamiliarFormat",
    version: named,
  });
});

// Scenario: observation/factory-status / Незнакомое слово состояния
test.each(["resting", "", "RUNNING", "unresponsive"])(
  "Незнакомое слово состояния: «%s»",
  (word) => {
    expect(translateSnapshot(changed({ lifecycle: { state: word } }))).toEqual({
      status: "unknown",
      reason: "unfamiliarStatus",
      word,
    });
  },
);
