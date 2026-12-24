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
    taskIds: [],
  });
  expect(translateSnapshot(sample("stopped"))).toMatchObject({ recorded: "stopped" });
});

test("Задачи, которые ведёт фабрика, прочитаны, а этап и попытка пропущены", () => {
  const entries = [{ taskId: "github:anna/bakery#155", stage: "implement", attempt: 2 }];
  const content = changed({ slots: { capacity: 1, entries } });
  expect(translateSnapshot(content)).toMatchObject({ taskIds: ["github:anna/bakery#155"] });
});

test("Снимок не назвал задачи: состояние всё равно известно", () => {
  const content = changed({ slots: undefined });
  expect(translateSnapshot(content)).toMatchObject({ recorded: "running", taskIds: undefined });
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
