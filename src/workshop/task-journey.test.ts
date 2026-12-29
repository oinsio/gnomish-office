import fc from "fast-check";
import { describe, expect, test } from "vitest";
import type { Check, Pipeline } from "./pipeline.ts";
import { collectAttempts, composeJourney, type JourneySources } from "./task-journey.ts";
import type { RecordedAttempt, RecordedCheck, RecordedOutcome, StopReport } from "./task-record.ts";

const attemptAt = (
  stage: string,
  attempt: number,
  changed: Partial<RecordedAttempt> = {},
): RecordedAttempt => ({
  stage,
  attempt,
  result: "passed",
  startedAt: `2026-12-26T${stage.length + 10}:0${attempt}:00Z`,
  checks: [],
  ...changed,
});
const recordedCheck = (name: string): RecordedCheck => ({
  name,
  outcome: "passed",
  outcomeWord: "pass",
  reason: null,
  details: null,
  findings: [],
});
const pipelineCheck = (label: string | null, keeper: Check["keeper"] = "kitten"): Check => ({
  label,
  kind: "command",
  kindWord: "command",
  keeper,
  command: null,
  givenName: null,
  isAdvisory: false,
});
const pipelineWith = (name: string, checks: Check[]): Pipeline => ({
  stages: [{ name, executor: { kind: "agent" }, checks, hasArbiter: false, hasCheckpoint: false }],
});

/** Путь, который цех складывает из этих записей состояния. */
const compose = (records: RecordedAttempt[][], sources: Partial<JourneySources> = {}) =>
  composeJourney({
    attempts: collectAttempts(records),
    pipeline: { stages: [] },
    isAwaitingHuman: false,
    outcome: null,
    ...sources,
  });
const visitsOf = (...records: RecordedAttempt[][]) =>
  compose(records).visits.map(({ stage, attempts }) => [
    stage,
    ...attempts.map(({ attempt }) => attempt),
  ]);

describe("Заходы на этапы", () => {
  // Scenario: workshop/task-journey / Попыток нет
  test("Попыток нет", () => {
    expect(visitsOf()).toEqual([]);
  });

  // Scenario: workshop/task-journey / Три этапа по порядку
  test("Одна попытка", () => {
    expect(visitsOf([attemptAt("specify", 0)])).toEqual([["specify", 0]]);
  });

  // Scenario: workshop/task-journey / Три этапа по порядку
  test("Три этапа по порядку", () => {
    const record = [
      attemptAt("specify", 0),
      attemptAt("implement", 0),
      attemptAt("implement", 1),
      attemptAt("deliver", 0),
    ];
    expect(visitsOf(record)).toEqual([
      ["specify", 0],
      ["implement", 0, 1],
      ["deliver", 0],
    ]);
  });

  // Scenario: workshop/task-journey / Три этапа по порядку
  test("Попытки одного захода пришли в порядке 1, 0", () => {
    const record = [attemptAt("implement", 1), attemptAt("implement", 0)];
    expect(visitsOf(record)).toEqual([["implement", 0, 1]]);
  });

  // Scenario: workshop/task-journey / Задача вернулась на этап
  test("Задача вернулась на этап", () => {
    const record = [attemptAt("review", 0), attemptAt("fix", 0), attemptAt("review", 1)];
    expect(visitsOf(record)).toEqual([
      ["review", 0],
      ["fix", 0],
      ["review", 1],
    ]);
  });

  // Scenario: workshop/task-journey / Задача вернулась на этап
  test("Задача трижды была на этапе review", () => {
    const stages = ["review", "fix", "review", "fix", "review"];
    const record = stages.map((stage, index) => attemptAt(stage, index));
    expect(visitsOf(record).filter(([stage]) => stage === "review")).toHaveLength(3);
  });
});

const anyRecords = fc.array(
  fc.array(
    fc
      .record({
        stage: fc.constantFrom("specify", "implement", "deliver"),
        attempt: fc.nat(3),
        startedAt: fc.constantFrom(null, "2026-12-26T10:00:00Z", "2026-12-26T11:00:00Z"),
        result: fc.constantFrom("passed", "qualityFailure"),
      })
      .map((known) => ({ ...known, checks: [] })),
    { maxLength: 6 },
  ),
  { maxLength: 6 },
);

describe("Попытка входит в путь один раз", () => {
  // Scenario: workshop/task-journey / Попытка записана дважды
  test("Попытка записана дважды", () => {
    const path = compose([
      [attemptAt("implement", 0, { result: "" })],
      [attemptAt("implement", 0, { result: "qualityFailure" })],
    ]);
    expect(path.visits).toMatchObject([
      { stage: "implement", attempts: [{ attempt: 0, result: "qualityFailure" }] },
    ]);
    expect(path.visits[0]?.attempts).toHaveLength(1);
  });

  // Scenario: workshop/task-journey / Попытка записана дважды
  test("Замечание есть только в ранней записи: в пути попытка из поздней", () => {
    const finding = { text: "Нет теста", place: null, details: null };
    const early = [{ ...recordedCheck("judge:a.md"), findings: [finding] }];
    const { visits } = compose([
      [attemptAt("implement", 0, { checks: early })],
      [attemptAt("implement", 0, { checks: [recordedCheck("judge:a.md")] })],
    ]);
    expect(visits[0]?.attempts[0]?.checks[0]?.findings).toEqual([]);
  });

  // Scenario: workshop/task-journey / Тот же номер попытки после возврата на этап
  test("Тот же номер попытки после возврата на этап", () => {
    const at = (time: string) => ({ startedAt: `2026-12-26T${time}:00Z` });
    expect(
      visitsOf(
        [attemptAt("review", 0, at("10:00"))],
        [attemptAt("fix", 0, at("10:20"))],
        [attemptAt("review", 0, at("10:40"))],
      ),
    ).toEqual([
      ["review", 0],
      ["fix", 0],
      ["review", 0],
    ]);
  });

  // Scenario: workshop/task-journey / Тот же номер попытки после возврата на этап
  test("Время начала не записано у обеих попыток: это одна попытка", () => {
    const attempt = attemptAt("review", 0, { startedAt: null });
    expect(visitsOf([attempt], [attempt])).toEqual([["review", 0]]);
  });

  // Scenario: workshop/task-journey / Попытка записана дважды
  test("Любая запись прочитана дважды: путь тот же", () => {
    fc.assert(
      fc.property(anyRecords, (records) => {
        const twice = records.flatMap((record) => [record, record]);
        expect(compose(twice)).toEqual(compose(records));
      }),
    );
  });

  // Scenario: workshop/task-journey / Три этапа по порядку
  test("Любые записи: в пути столько попыток, сколько их разных в записях", () => {
    fc.assert(
      fc.property(anyRecords, (records) => {
        const different = new Set(
          records.flat().map((known) => `${known.stage} ${known.attempt} ${known.startedAt}`),
        );
        const { visits } = compose(records);
        expect(visits.flatMap(({ attempts }) => attempts)).toHaveLength(different.size);
      }),
    );
  });
});

describe("Название проверки в пути", () => {
  const checksOf = (names: string[], pipeline: Pipeline, stage = "implement") =>
    compose([[attemptAt(stage, 0, { checks: names.map(recordedCheck) })]], {
      pipeline,
    }).visits[0]?.attempts[0]?.checks.map(({ label, keeper }) => [label, keeper]);
  const judge = "judge:stages/implement/acceptance.md";

  // Scenario: workshop/task-journey / Название по месту в списке проверок
  test("Название по месту в списке проверок", () => {
    const known = [pipelineCheck("Тесты"), pipelineCheck("Код понятен", "judge")];
    expect(checksOf(["command:npm test", judge], pipelineWith("implement", known))).toEqual([
      ["Тесты", "kitten"],
      ["Код понятен", "judge"],
    ]);
  });

  // Scenario: workshop/task-journey / Название по месту в списке проверок
  test("На этапе две проверки, а записано три: третья названа словом фабрики", () => {
    const known = [pipelineCheck("Тесты"), pipelineCheck("Стиль")];
    expect(checksOf(["a", "b", judge], pipelineWith("implement", known))).toEqual([
      ["Тесты", "kitten"],
      ["Стиль", "kitten"],
      [judge, null],
    ]);
  });

  // Scenario: workshop/task-journey / Название по месту в списке проверок
  test("У проверки в конвейере нет названия: названа словом фабрики", () => {
    expect(checksOf(["builtin:lint"], pipelineWith("implement", [pipelineCheck(null)]))).toEqual([
      ["builtin:lint", "kitten"],
    ]);
  });

  // Scenario: workshop/task-journey / Этапа нет в конвейере
  test("Этапа нет в конвейере", () => {
    const pipeline = pipelineWith("implement", [pipelineCheck("Тесты")]);
    expect(checksOf(["command:npm test"], pipeline, "polish")).toEqual([
      ["command:npm test", null],
    ]);
  });
});

const question: StopReport = {
  kind: "decisionNeeded",
  question: "Удалять сразу или спросить?",
  options: ["Удалять сразу", "Спросить"],
  consults: [{ verdict: "cannotDecide", reason: "мало сведений" }],
};
const approval: StopReport = { kind: "awaitingApproval", stage: "specify" };
const aborted: StopReport = { kind: "aborted", round: "implement#2", cause: "disk is full" };
const stopped = (report: StopReport): RecordedOutcome => ({ kind: "stopped", report });

describe("Отчёт об остановке", () => {
  // Scenario: workshop/task-journey / Есть ли отчёт
  test.each<[string, boolean, RecordedOutcome | null | undefined, StopReport | undefined]>([
    ["ждёт, остановка с отчётом", true, stopped(question), question],
    ["ждёт, пройден этап с контрольной точкой", true, stopped(approval), approval],
    ["ждёт, работа не сохранена", true, stopped(aborted), aborted],
    ["ждёт, итога нет", true, null, undefined],
    ["ждёт, пройдена до конца", true, { kind: "completed" }, undefined],
    ["ждёт, документы неизвестны", true, undefined, undefined],
    ["в работе или ушла из цеха, остановка с отчётом", false, stopped(question), undefined],
  ])("Есть ли отчёт: %s", (_case, isAwaitingHuman, outcome, report) => {
    expect(compose([], { isAwaitingHuman, outcome }).stopReport).toEqual(report);
  });

  // Scenario: workshop/task-journey / Подробности по виду остановки
  test.each<StopReport>([
    question,
    { kind: "attemptsExhausted", limit: 3 },
    { kind: "budgetExhausted", bound: "20 USD" },
    { kind: "cannotVerify", check: "judge:a.md", reason: "сбой", details: "строка" },
    { kind: "cannotExecute", cause: "сбой" },
    { kind: "pipelineMismatch", staleStage: "review", executorVersion: null },
    approval,
    aborted,
  ])("Подробности по виду остановки: $kind", (report) => {
    const path = compose([], { isAwaitingHuman: true, outcome: stopped(report) });
    expect(path.stopReport).toEqual(report);
  });

  // Scenario: workshop/task-journey / Незнакомый вид остановки
  test("Незнакомый вид остановки", () => {
    const outcome = stopped({ kind: "unknown", word: "solarFlare" });
    expect(compose([], { isAwaitingHuman: true, outcome }).stopReport).toEqual({
      kind: "unknown",
      word: "solarFlare",
    });
  });
});
