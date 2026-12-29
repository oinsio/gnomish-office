// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { supportDialogs } from "../../../tests/fixtures/dialog-window.ts";
import { linesOf, openCard, section } from "../../../tests/fixtures/open-workshop.tsx";
import {
  readDocuments,
  recordedAttempt,
  recordedCheck,
} from "../../../tests/fixtures/shown-documents.ts";
import type { RecordedAttempt } from "../../workshop/task-record.ts";

beforeAll(supportDialogs);
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});

const title = "Путь задачи";

/** Строки раздела, когда записаны эти попытки. */
async function linesWith(...list: RecordedAttempt[]) {
  await openCard({ documents: readDocuments({ list }) });
  return linesOf(title);
}

describe("Заходы и попытки", () => {
  // Scenario: ui/task-card / Путь с возвратом работы
  test.each([
    ["passed", "пройдена"],
    ["qualityFailure", "работу вернули"],
    ["cannotVerify", "не удалось проверить"],
    ["decisionNeeded", "гном задал вопрос"],
    ["budgetExhausted", "кончился бюджет"],
    ["timeTravel", "timeTravel"],
  ])("Итог %s", async (result, text) => {
    expect(await linesWith(recordedAttempt({ result }))).toEqual([
      "1. specify",
      `Попытка 0: ${text}`,
    ]);
  });

  // Scenario: ui/task-card / Путь с возвратом работы
  test("Два захода на один этап, каждый со своими попытками", async () => {
    const lines = await linesWith(
      recordedAttempt({ stage: "deliver" }),
      recordedAttempt({ stage: "polish" }),
      recordedAttempt({ stage: "deliver", attempt: 1 }),
    );
    expect(lines).toEqual([
      "2. deliver",
      "Попытка 0: пройдена",
      "polish",
      "Попытка 0: пройдена",
      "2. deliver",
      "Попытка 1: пройдена",
    ]);
  });

  // Scenario: ui/task-card / Время в поясе устройства
  test("Время начала показано в поясе устройства", async () => {
    const lines = await linesWith(recordedAttempt({ startedAt: "2026-01-14T21:30:59Z" }));
    expect(lines).toContain("Попытка 0: пройдена, начата 2026-01-15 02:30");
  });

  // Scenario: ui/task-card / Часть пути не прочитана
  test.each([
    [true, ["Часть пути прочитать не удалось", "Попыток ещё не было"]],
    [false, ["Попыток ещё не было"]],
  ])("Часть записей не прочитана: %j", async (isPartial, lines) => {
    await openCard({ documents: readDocuments({ isPartial }) });
    expect(linesOf(title)).toEqual(lines);
  });
});

describe("Проверки и замечания в пути", () => {
  // Scenario: ui/task-card / Проверки попытки с замечанием судьи
  test("У замечания записано место, у проверки причина и подробности", async () => {
    const finding = { text: "[ссылка](https://example.com)", place: "src/list.ts:12" };
    const checks = [
      recordedCheck(),
      recordedCheck({
        name: "judge:a.md",
        outcome: "failed",
        findings: [
          { ...finding, details: "строка 1\nстрока 2" },
          { text: "Второе", place: null, details: null },
        ],
      }),
      recordedCheck({
        name: "external:ci",
        outcome: "cannotVerify",
        reason: "нет связи",
        details: "timeout\nretry",
      }),
      recordedCheck({ name: "command:lint", outcome: "unknown", outcomeWord: "skipped" }),
    ];
    expect(await linesWith(recordedAttempt({ checks }))).toEqual([
      "1. specify",
      "Попытка 0: пройдена",
      "command:npm test: прошла",
      "judge:a.md: не прошла",
      finding.text,
      finding.place,
      "строка 1\nстрока 2",
      "Второе",
      "external:ci: не удалось проверить",
      "нет связи",
      "timeout\nretry",
      "command:lint: skipped",
    ]);
    expect(section(title)?.querySelector("a")).toBeNull();
  });
});
