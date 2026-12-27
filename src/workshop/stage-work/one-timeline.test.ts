import { describe, expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import type { ObservedCheck, TaskObservation } from "../task-observation.ts";
import { joinTimeline } from "./one-timeline.ts";

const address = { taskNumber: "170", stage: "implement", attempt: 0 };
const check: ObservedCheck = {
  kind: "checkFinished",
  keeper: null,
  checkIndex: null,
  outcome: "unknown",
  isAdvisory: false,
};

/** Запись журнала о проверке с этим номером. */
const inLedger = (at: string, checkIndex = 0): TaskObservation => ({
  ...address,
  ...check,
  checkIndex,
  at: Temporal.Instant.from(at),
});

/** Строка текстового журнала о проверке котёнка. Время записано без пояса. */
const inLog = (
  time: string | null,
  outcome: ObservedCheck["outcome"] = "passed",
): TaskObservation => ({
  ...address,
  ...check,
  keeper: "kitten",
  outcome,
  localTime: time === null ? null : Temporal.PlainDateTime.from(time),
});

const checksIn = (...observations: TaskObservation[]) =>
  joinTimeline(observations)
    .filter((observation) => observation.kind === "checkFinished")
    .map(({ checkIndex, outcome }) => [checkIndex, outcome]);

describe("Две записи об одной проверке", () => {
  // Scenario: workshop/stage-progress / Проверка записана в обоих журналах
  test.each([
    ["0,9 секунды", "2026-01-15T15:00:00.900", [[0, "passed"]]],
    [
      "1,1 секунды",
      "2026-01-15T15:00:01.100",
      [
        [null, "passed"],
        [0, "unknown"],
      ],
    ],
  ])("Время расходится на %s", (_difference, time, checks) => {
    expect(checksIn(inLog(time), inLedger("2026-01-15T12:00:00Z"))).toEqual(checks);
  });

  // Scenario: workshop/stage-progress / Проверка записана в обоих журналах
  test("Запись журнала пришла раньше строки текстового журнала: исход известен", () => {
    const checks = checksIn(inLedger("2026-01-15T12:00:00Z"), inLog("2026-01-15T12:00:00"));
    expect(checks).toEqual([[0, "passed"]]);
  });

  // Scenario: workshop/stage-progress / Запись о другом этапе
  // Scenario: workshop/stage-progress / Запись о прошлой попытке
  test.each([{ stage: "deliver" }, { attempt: 1 }])(
    "Записи сделаны одновременно, но о разном: %j",
    (changed) => {
      const other = { ...inLedger("2026-01-15T12:00:00Z"), ...changed };
      expect(checksIn(inLog("2026-01-15T15:00:00"), other)).toHaveLength(2);
    },
  );

  // Scenario: workshop/stage-progress / Пояс времени текстового журнала не важен
  test("Одна пара записей случайно подходит к другому поясу: верен тот, к которому подходит больше", () => {
    const checks = checksIn(
      inLog("2026-01-15T17:00:00", "passed"),
      inLog("2026-01-15T17:15:00", "failed"),
      inLog("2026-01-15T17:30:10", "cannotVerify"),
      inLedger("2026-01-15T12:15:00Z", 1),
      inLedger("2026-01-15T12:30:10Z", 2),
    );
    expect(checks).toEqual([
      [null, "passed"],
      [1, "failed"],
      [2, "cannotVerify"],
    ]);
  });

  // Scenario: workshop/stage-progress / Проверка записана в обоих журналах
  test("Две быстрые проверки в одну секунду: у каждой свой номер и свой исход", () => {
    const checks = checksIn(
      inLog("2026-01-15T15:00:00.100"),
      inLog("2026-01-15T15:00:00.700", "failed"),
      inLedger("2026-01-15T12:00:00.100Z", 0),
      inLedger("2026-01-15T12:00:00.700Z", 1),
    );
    expect(checks).toEqual([
      [0, "passed"],
      [1, "failed"],
    ]);
  });

  // Scenario: workshop/stage-progress / Пояс времени текстового журнала не важен
  test.each([
    "2026-01-15T23:59:59",
    "2026-01-16T04:59:59",
    "2026-01-15T20:29:59",
    "2026-01-16T05:44:59",
  ])(
    "Местное время %s: за секунду до полуночи всемирного времени закончилась одна проверка",
    (time) => {
      expect(checksIn(inLog(time), inLedger("2026-01-15T23:59:59Z"))).toEqual([[0, "passed"]]);
    },
  );

  // Scenario: workshop/stage-progress / Пояс времени текстового журнала не важен
  test("Между двумя проверками ровно 15 минут: каждая сведена со своей записью", () => {
    const checks = checksIn(
      inLog("2026-01-15T17:00:00", "passed"),
      inLog("2026-01-15T17:15:00", "failed"),
      inLedger("2026-01-15T12:00:00Z", 0),
      inLedger("2026-01-15T12:15:00Z", 1),
    );
    expect(checks).toEqual([
      [0, "passed"],
      [1, "failed"],
    ]);
  });

  // Scenario: workshop/stage-progress / Пояс времени текстового журнала не важен
  test("Время в строке не читается: она прочитана, но с записью журнала не сведена", () => {
    const checks = checksIn(inLog(null), inLedger("2026-01-15T12:00:00Z"));
    expect(checks).toEqual([
      [null, "passed"],
      [0, "unknown"],
    ]);
  });
});

describe("Порядок событий двух журналов", () => {
  const roundAt = (at: string): TaskObservation => ({
    ...address,
    kind: "workRoundFinished",
    at: Temporal.Instant.from(at),
  });
  const startedAt = (time: string): TaskObservation => ({
    ...address,
    kind: "attemptStarted",
    localTime: Temporal.PlainDateTime.from(time),
  });
  const kindsOf = (...observations: TaskObservation[]) =>
    joinTimeline(observations).map(({ kind }) => kind);

  // Scenario: workshop/stage-progress / Гном продолжил попытку
  test("Пояс виден по общей проверке: гном продолжил попытку позже конца круга", () => {
    const kinds = kindsOf(
      startedAt("2026-01-15T17:20:00"),
      inLog("2026-01-15T17:10:00"),
      inLedger("2026-01-15T12:10:00Z"),
      roundAt("2026-01-15T12:09:00Z"),
    );
    expect(kinds).toEqual(["workRoundFinished", "checkFinished", "attemptStarted"]);
  });

  // Scenario: workshop/stage-progress / Гном продолжил попытку
  test("Пояс виден по вопросу: он и конец круга записаны почти сразу", () => {
    const question: TaskObservation = {
      ...address,
      kind: "questionAsked",
      localTime: Temporal.PlainDateTime.from("2026-01-15T17:00:00"),
    };
    const kinds = kindsOf(
      startedAt("2026-01-15T17:20:00"),
      question,
      roundAt("2026-01-15T12:00:00.600Z"),
    );
    expect(kinds).toEqual(["questionAsked", "workRoundFinished", "attemptStarted"]);
  });

  // Scenario: workshop/stage-progress / Конец круга на этапе без арбитра
  test("Общих записей нет: конец круга считается поздним", () => {
    const kinds = kindsOf(roundAt("2026-01-15T12:00:00Z"), startedAt("2026-01-15T16:59:00"));
    expect(kinds).toEqual(["attemptStarted", "workRoundFinished"]);
  });
});
