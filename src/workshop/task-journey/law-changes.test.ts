import { describe, expect, test } from "vitest";
import { composeJourney, type TaskRun } from "../task-journey.ts";
import type { RecordedAttempt } from "../task-record.ts";

const at = (time: string) => `2026-12-26T${time}:00Z`;
const attemptAt = (stage: string, attempt: number, time: string | null): RecordedAttempt => ({
  stage,
  attempt,
  result: "passed",
  startedAt: time === null ? null : at(time),
  checks: [],
});
/** Подход, который начался в это время. Без закона его коммит неизвестен. */
const runAt = (time: string, lawCommit: string | null): TaskRun => ({
  startedAt: at(time),
  lawCommit,
});

/** Что стоит перед каждой попыткой пути: `implement 1: смена на Б`. */
function marksOf(attempts: RecordedAttempt[], runs: TaskRun[]) {
  const { visits } = composeJourney({
    attempts,
    runs,
    pipeline: { stages: [] },
    isAwaitingHuman: false,
    outcome: null,
  });
  return visits.flatMap(({ stage, attempts: inVisit }) =>
    inVisit.flatMap(({ attempt, lawMark }) => {
      if (!lawMark) return [];
      const words = lawMark.kind === "changed" ? `смена на ${lawMark.commit}` : "закон неизвестен";
      return [`${stage} ${attempt}: ${words}`];
    }),
  );
}

describe("Подходы в пути задачи", () => {
  // Scenario: workshop/task-journey / Закон сменился между подходами
  test("Закон сменился между подходами", () => {
    const attempts = [
      attemptAt("specify", 0, "10:00"),
      attemptAt("implement", 0, "11:00"),
      attemptAt("implement", 1, "13:00"),
    ];
    expect(marksOf(attempts, [runAt("09:59", "А"), runAt("12:30", "Б")])).toEqual([
      "implement 1: смена на Б",
    ]);
  });

  // Scenario: workshop/task-journey / Что стоит перед первой попыткой подхода
  test.each([
    ["А", "А", []],
    ["А", "Б", ["implement 1: смена на Б"]],
    [null, "Б", ["implement 1: смена на Б"]],
    ["А", null, ["implement 1: закон неизвестен"]],
    [null, null, ["implement 1: закон неизвестен"]],
  ])("Что стоит перед первой попыткой подхода: законы %s и %s", (first, second, marks) => {
    const attempts = [attemptAt("implement", 0, "11:00"), attemptAt("implement", 1, "13:00")];
    expect(marksOf(attempts, [runAt("10:59", first), runAt("12:30", second)])).toEqual(marks);
  });

  // Scenario: workshop/task-journey / Подход без попыток
  test("Подход без попыток", () => {
    const attempts = [attemptAt("implement", 0, "11:00"), attemptAt("implement", 1, "15:00")];
    const runs = [runAt("10:59", "А"), runAt("12:30", "Б"), runAt("14:00", "В")];
    expect(marksOf(attempts, runs)).toEqual(["implement 1: смена на В"]);
  });

  // Scenario: workshop/task-journey / Подход без попыток
  test("Последний подход ещё без попыток: смены закона в пути нет", () => {
    const attempts = [attemptAt("implement", 0, "11:00")];
    expect(marksOf(attempts, [runAt("10:59", "А"), runAt("12:30", "Б")])).toEqual([]);
  });

  // Scenario: workshop/task-journey / Попытка без времени начала
  test("Попытка без времени начала", () => {
    const attempts = [
      attemptAt("implement", 0, "11:00"),
      attemptAt("implement", 1, null),
      attemptAt("implement", 2, "13:00"),
    ];
    expect(marksOf(attempts, [runAt("10:59", "А"), runAt("12:30", "Б")])).toEqual([
      "implement 2: смена на Б",
    ]);
  });

  // Scenario: workshop/task-journey / Попытка без времени начала
  test("Времени нет у самой первой попытки: она относится к первому подходу", () => {
    const attempts = [attemptAt("implement", 0, null), attemptAt("implement", 1, "13:00")];
    expect(marksOf(attempts, [runAt("10:59", "А"), runAt("12:30", "Б")])).toEqual([
      "implement 1: смена на Б",
    ]);
  });

  // Scenario: workshop/task-journey / Подходы неизвестны
  test("Подходы неизвестны", () => {
    const attempts = [attemptAt("implement", 0, "11:00"), attemptAt("implement", 1, "13:00")];
    const { visits } = composeJourney({
      attempts,
      runs: [],
      pipeline: { stages: [] },
      isAwaitingHuman: false,
      outcome: null,
    });
    expect(marksOf(attempts, [])).toEqual([]);
    expect(
      visits.map(({ stage, attempts: inVisit }) => [stage, inVisit.map((one) => one.attempt)]),
    ).toEqual([["implement", [0, 1]]]);
  });

  // Scenario: workshop/task-journey / Закон сменился между подходами
  test("Попытка начата в ту же секунду, что и подход: она относится к этому подходу", () => {
    const attempts = [attemptAt("implement", 0, "11:00"), attemptAt("implement", 1, "12:30")];
    expect(marksOf(attempts, [runAt("10:59", "А"), runAt("12:30", "Б")])).toEqual([
      "implement 1: смена на Б",
    ]);
  });

  // Scenario: workshop/task-journey / Закон сменился между подходами
  test("Попытка начата раньше первого подхода: она относится к первому подходу", () => {
    const attempts = [attemptAt("implement", 0, "09:00"), attemptAt("implement", 1, "13:00")];
    expect(marksOf(attempts, [runAt("10:59", "А"), runAt("12:30", "Б")])).toEqual([
      "implement 1: смена на Б",
    ]);
  });

  // Scenario: workshop/task-journey / Закон сменился между подходами
  test("Смена приходится на первую попытку нового захода: строка стоит в новом заходе", () => {
    const attempts = [attemptAt("specify", 0, "11:00"), attemptAt("implement", 0, "13:00")];
    expect(marksOf(attempts, [runAt("10:59", "А"), runAt("12:30", "Б")])).toEqual([
      "implement 0: смена на Б",
    ]);
  });

  // Scenario: workshop/task-journey / Что стоит перед первой попыткой подхода
  test("Три подхода с законами А, Б, А: две смены закона", () => {
    const attempts = [
      attemptAt("implement", 0, "11:00"),
      attemptAt("implement", 1, "13:00"),
      attemptAt("implement", 2, "15:00"),
    ];
    const runs = [runAt("10:59", "А"), runAt("12:30", "Б"), runAt("14:00", "А")];
    expect(marksOf(attempts, runs)).toEqual(["implement 1: смена на Б", "implement 2: смена на А"]);
  });

  // Scenario: workshop/task-journey / Закон сменился между подходами
  test("Время подхода записано с другим смещением: сравнивается момент, а не текст", () => {
    const attempts = [attemptAt("implement", 0, "11:00"), attemptAt("implement", 1, "13:00")];
    const second = { startedAt: "2026-12-26T15:30:00+03:00", lawCommit: "Б" };
    expect(marksOf(attempts, [runAt("10:59", "А"), second])).toEqual(["implement 1: смена на Б"]);
  });
});

// Scenario: workshop/task-journey / Что стоит перед первой попыткой подхода
test("У подхода две попытки: смена закона стоит только перед первой", () => {
  const attempts = [
    attemptAt("implement", 0, "11:00"),
    attemptAt("implement", 1, "13:00"),
    attemptAt("implement", 2, "14:00"),
  ];
  expect(marksOf(attempts, [runAt("10:59", "А"), runAt("12:30", "Б")])).toEqual([
    "implement 1: смена на Б",
  ]);
});
