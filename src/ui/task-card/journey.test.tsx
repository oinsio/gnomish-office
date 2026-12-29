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

describe("Закон в пути задачи", () => {
  const first = "3bb10ebb00000000000000000000000000000000";
  const second = "4cc20fcc00000000000000000000000000000000";
  const known = (commit: string) => ({ state: "known" as const, commit });
  const unknown = { state: "unknown" as const, reason: "historyTooShort" as const };
  type Law = ReturnType<typeof known> | typeof unknown;
  /** Подход, который начался в этот час. У неизвестного закона и у пропавшего коммита даты нет. */
  const runAt = (hour: number, law: Law, committedAt: string | null = "2026-12-28T06:00:00Z") => ({
    startedAt: `2026-12-26T${hour}:00:00Z`,
    law,
    committedAt: law.state === "known" ? committedAt : null,
  });
  const attempts = [
    recordedAttempt({ startedAt: "2026-12-26T10:30:00Z", result: "decisionNeeded" }),
    recordedAttempt({ attempt: 1, startedAt: "2026-12-26T12:30:00Z" }),
  ];
  type Runs = NonNullable<NonNullable<Parameters<typeof readDocuments>[0]>["runs"]>;
  async function linesWithRuns(runs: Runs, list = attempts) {
    await openCard({ documents: readDocuments({ list, runs }) });
    return linesOf(title).map((line) => line?.replace(/, начата .*$/, ""));
  }
  const runsOf = (...list: ReturnType<typeof runAt>[]): Runs => ({ state: "known", list });

  // Scenario: ui/task-card / Строка о смене закона
  test("Закон сменился между подходами: строка с коммитом и днём стоит перед попыткой", async () => {
    const runs = runsOf(runAt(10, known(first)), runAt(12, known(second)));
    expect(await linesWithRuns(runs)).toEqual([
      "1. specify",
      "Попытка 0: гном задал вопрос",
      "Закон сменился: коммит 4cc20fc от 28 дек. 2026 г.",
      "Попытка 1: пройдена",
    ]);
  });

  // Scenario: ui/task-card / Строка о смене закона
  test("Коммита закона больше нет в клоне: строка называет 7 знаков коммита без дня", async () => {
    const runs = runsOf(runAt(10, known(first)), runAt(12, known(second), null));
    expect(await linesWithRuns(runs)).toContain("Закон сменился: коммит 4cc20fc");
  });

  // Scenario: ui/task-card / Закон не менялся
  test("Закон не менялся: строк о законе нет", async () => {
    const runs = runsOf(runAt(10, known(first)), runAt(12, known(first)));
    expect(await linesWithRuns(runs)).toEqual([
      "1. specify",
      "Попытка 0: гном задал вопрос",
      "Попытка 1: пройдена",
    ]);
  });

  // Scenario: ui/task-card / Закон подхода узнать не удалось
  test("Закон подхода неизвестен: перед его первой попыткой стоят слова об этом", async () => {
    const runs = runsOf(runAt(10, known(first)), runAt(12, unknown));
    expect(await linesWithRuns(runs)).toEqual([
      "1. specify",
      "Попытка 0: гном задал вопрос",
      "Задача вернулась в работу. Закон этого подхода узнать не удалось",
      "Попытка 1: пройдена",
    ]);
  });

  // Scenario: ui/task-card / Подходы узнать не удалось
  test("Подходы узнать не удалось: раздел говорит об этом один раз, а путь показан", async () => {
    expect(await linesWithRuns({ state: "unknown" })).toEqual([
      "Узнать, менялся ли закон, не удалось",
      "1. specify",
      "Попытка 0: гном задал вопрос",
      "Попытка 1: пройдена",
    ]);
  });

  // Scenario: ui/task-card / Подходы узнать не удалось
  test("Подходы узнать не удалось, а попыток ещё не было: слов о законе нет", async () => {
    expect(await linesWithRuns({ state: "unknown" }, [])).toEqual(["Попыток ещё не было"]);
  });
});
