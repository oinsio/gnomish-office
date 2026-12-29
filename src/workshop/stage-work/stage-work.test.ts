import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { plainArbiter } from "../../../tests/fixtures/plain-stage.ts";
import { stageWith } from "../../../tests/fixtures/stage-checks.ts";
import { Temporal } from "../../shared/clock.ts";
import type { TaskObservation } from "../task-observation.ts";
import { describeStageWork } from "./stage-work.ts";

const noon = Temporal.Instant.from("2026-01-15T12:00:00Z");

type Drafted = {
  [Kind in TaskObservation["kind"]]: { kind: Kind } & Partial<
    Extract<TaskObservation, { kind: Kind; at: unknown }>
  >;
}[TaskObservation["kind"]];

/** Наблюдения об одной задаче, по секунде между соседними. */
const observe = (...drafts: Drafted[]): TaskObservation[] =>
  drafts.map((draft, second) => ({
    taskNumber: "170",
    stage: "implement",
    attempt: 0,
    keeper: "kitten",
    checkIndex: null,
    outcome: "passed",
    verdict: "decided",
    isAdvisory: false,
    at: noon.add({ seconds: second }),
    ...draft,
  }));

const attempt = { kind: "attemptStarted" } as const;
const round = { kind: "workRoundFinished" } as const;
const question = { kind: "questionAsked" } as const;
const consulted = { kind: "arbiterConsulted" } as const;
const started = { kind: "checkStarted" } as const;
const finished = { kind: "checkFinished" } as const;

const plain = stageWith(["command", "judgement"]);
const withArbiter = stageWith(["command", "judgement"], { arbiter: plainArbiter() });
const uncheckedStage = stageWith([]);
const task = { taskNumber: "170", stage: "implement", attempt: 0 };

const workOf = (stage: typeof plain, drafts: Drafted[], snapshotAttempt = 0) =>
  describeStageWork({ ...task, attempt: snapshotAttempt }, stage, observe(...drafts));
const progressOf = (stage: typeof plain, ...drafts: Drafted[]) => workOf(stage, drafts).progress;

describe("Ход этапа: таблица событий", () => {
  // Scenario: workshop/stage-progress / Проверки начались по первой проверке
  test.each([
    ["гном работает", plain, [], attempt, "working"],
    ["идут проверки", plain, [started], attempt, "working"],
    ["арбитр выбирает", withArbiter, [question], attempt, "working"],
    ["гном работает", plain, [], round, "verifying"],
    ["идут проверки", plain, [started], round, "verifying"],
    ["гном работает, проверок у этапа нет", uncheckedStage, [], round, "working"],
    ["гном работает, есть арбитр", withArbiter, [], round, "working"],
    ["идут проверки, есть арбитр", withArbiter, [started], round, "verifying"],
    ["арбитр выбирает", withArbiter, [question], round, "deciding"],
    ["гном работает, есть арбитр", withArbiter, [], question, "deciding"],
    ["идут проверки, есть арбитр", withArbiter, [started], question, "deciding"],
    ["арбитр выбирает", withArbiter, [question], question, "deciding"],
    ["гном работает", plain, [], question, "working"],
    ["идут проверки", plain, [started], question, "verifying"],
    ["гном работает", withArbiter, [], consulted, "working"],
    ["идут проверки", withArbiter, [started], consulted, "verifying"],
    ["арбитр выбирает", withArbiter, [question], consulted, "working"],
    ["гном работает", withArbiter, [], started, "verifying"],
    ["гном работает", withArbiter, [], finished, "verifying"],
    ["идут проверки", withArbiter, [started], finished, "verifying"],
    ["арбитр выбирает", withArbiter, [question], started, "verifying"],
    ["арбитр выбирает", withArbiter, [question], finished, "verifying"],
  ] as const)("Было «%s», случилось $3.kind", (...[, stage, before, event, progress]) => {
    expect(progressOf(stage, ...before, event)).toBe(progress);
  });

  test.each([
    ["номер попытки вырос в снимке", { attempt: 1 }],
    ["задача перешла на другой этап", { stage: "deliver" }],
  ])("Шли проверки или выбирал арбитр, и %s: гном работает", (_event, changed) => {
    for (const before of [started, question]) {
      const now = { ...task, ...changed };
      expect(describeStageWork(now, withArbiter, observe(before)).progress).toBe("working");
    }
  });
});

// Scenario: workshop/stage-progress / О проверках ничего не известно
test("Наблюдений нет: гном работает, и о проверках сказать нечего", () => {
  expect(workOf(plain, [], 2)).toEqual({
    attempt: 2,
    progress: "working",
    checkers: [],
    lastOutcome: null,
    finishedChecks: [],
    verdicts: [],
  });
});

// Scenario: workshop/stage-progress / Конец круга на этапе без арбитра
test("Конец круга, в котором гном задал вопрос: гном работает", () => {
  expect(progressOf(plain, question, round)).toBe("working");
  expect(progressOf(plain, question, round, round)).toBe("verifying");
});

describe("Попытка, к которой относится ход", () => {
  // Scenario: workshop/stage-progress / Запись о прошлой попытке
  test("Снимок отстал: верна самая поздняя попытка из наблюдений", () => {
    expect(workOf(plain, [started, { ...attempt, attempt: 1 }])).toMatchObject({
      attempt: 1,
      progress: "working",
    });
  });

  // Scenario: workshop/stage-progress / Запись о прошлой попытке
  test("Проверка прошлой попытки кончилась уже в новой: ход прежний", () => {
    const drafts = [{ ...started, attempt: 1 }, finished] as const;
    expect(workOf(plain, [...drafts])).toMatchObject({ attempt: 1, lastOutcome: null });
  });

  // Scenario: workshop/stage-progress / Запись о прошлой попытке
  test("После ответа человека счёт попыток начался заново: прежние попытки забыты", () => {
    const drafts = [{ ...finished, attempt: 2 }, attempt] as const;
    expect(workOf(plain, [...drafts])).toMatchObject({
      attempt: 0,
      progress: "working",
      finishedChecks: [],
    });
  });
});

describe("Что известно о проверках", () => {
  // Scenario: workshop/stage-progress / Гном продолжил попытку
  test("После нового захода началась ещё одна попытка: проверки этого захода известны", () => {
    const { finishedChecks } = workOf(plain, [
      { ...finished, attempt: 2 },
      attempt,
      { ...finished, outcome: "failed" },
      { ...attempt, attempt: 1 },
    ]);
    expect(finishedChecks).toEqual([{ attempt: 0, keeper: "kitten", outcome: "failed" }]);
  });

  // Scenario: workshop/staff / Обязательная проверка не прошла
  test("Прошлая пачка не прошла, а гном продолжил ту же попытку: у новых проверок все на месте", () => {
    const drafts = [{ ...finished, outcome: "failed" }, attempt, round] as const;
    expect(workOf(plain, [...drafts])).toMatchObject({
      checkers: [
        { keeper: "kitten", activity: "waiting" },
        { keeper: "judge", activity: "waiting" },
      ],
      lastOutcome: null,
    });
  });

  // Scenario: workshop/staff / Проверка котёнка кончилась, проверка судьи началась
  test("Проверка котёнка идёт, кончилась, началась следующая: известно, кто занят и чем", () => {
    const stage = stageWith(["command", "command", "judgement"]);
    const known = (...drafts: Drafted[]) => {
      const { checkers, lastOutcome } = workOf(stage, drafts);
      return [...checkers.map(({ keeper, activity }) => `${keeper} ${activity}`), lastOutcome];
    };
    const advisory = { ...finished, outcome: "failed", isAdvisory: true } as const;
    expect(known(started)).toEqual(["kitten checking", "judge waiting", null]);
    expect(known(started, finished)).toEqual(["kitten waiting", "judge waiting", "passed"]);
    expect(known(started, finished, started, advisory)).toEqual(["judge waiting", "failed"]);
  });

  // Scenario: workshop/stage-progress / Гном продолжил попытку
  test("Гном взялся за доработку: исход не показан, но в списке законченных проверок он есть", () => {
    const work = workOf(plain, [
      { ...finished, outcome: "failed" },
      { ...attempt, attempt: 1 },
    ]);
    expect(work.lastOutcome).toBeNull();
    expect(work.finishedChecks).toEqual([{ attempt: 0, keeper: "kitten", outcome: "failed" }]);
  });

  // Scenario: workshop/stage-progress / Арбитр решил, и гном продолжил
  test("Гном продолжил попытку: итог арбитра известен", () => {
    const { progress, verdicts } = workOf(withArbiter, [question, consulted, attempt]);
    expect({ progress, verdicts }).toEqual({ progress: "working", verdicts: ["decided"] });
  });

  // Scenario: workshop/stage-progress / Исполнитель по номеру проверки
  test.each([
    [0, "kitten"],
    [1, "judge"],
    [2, null],
  ])("Запись называет только номер %i: исполнитель %s", (checkIndex, keeper) => {
    const { finishedChecks } = workOf(plain, [{ ...finished, keeper: null, checkIndex }]);
    expect(finishedChecks).toMatchObject([{ keeper }]);
  });

  // Scenario: workshop/stage-progress / Без текстового журнала исход неизвестен
  test("Исход неизвестен: показывать нечего", () => {
    expect(workOf(plain, [{ ...finished, outcome: "unknown" }]).lastOutcome).toBeNull();
  });
});

const anyDrafts = fc.array(
  fc.record({
    kind: fc.constantFrom(
      "attemptStarted",
      "workRoundFinished",
      "questionAsked",
      "arbiterConsulted",
      "checkStarted",
      "checkFinished",
    ),
    attempt: fc.integer({ min: 0, max: 2 }),
    keeper: fc.constantFrom("kitten", "judge", null),
    outcome: fc.constantFrom("passed", "failed", "unknown"),
  }),
  { maxLength: 12 },
) as fc.Arbitrary<Drafted[]>;

// Scenario: workshop/stage-progress / Гном продолжил попытку
// Scenario: workshop/stage-progress / Запись о прошлой попытке
test("Порядок, в котором пришли наблюдения, и повторы на итог не влияют", () => {
  fc.assert(
    fc.property(anyDrafts, fc.constantFrom(plain, withArbiter), (drafts, stage) => {
      const observations = observe(...drafts);
      const work = describeStageWork(task, stage, observations);
      expect(describeStageWork(task, stage, observations.toReversed())).toEqual(work);
      expect(describeStageWork(task, stage, [...observations, ...observations])).toEqual(work);
    }),
  );
});
