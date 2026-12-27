import { describe, expect, test } from "vitest";
import { stageWith } from "../../../tests/fixtures/stage-checks.ts";
import type { CheckKeeper, CheckKind } from "../pipeline.ts";
import type { CheckOutcome } from "../task-observation.ts";
import { findCheckers } from "./checkers-at-task.ts";

const done = (
  keeper: CheckKeeper | null,
  outcome: CheckOutcome = "passed",
  isAdvisory = false,
) => ({ keeper, outcome, isAdvisory, checkIndex: null as number | null });

type Case = {
  checks: CheckKind[];
  finished?: ReturnType<typeof done>[];
  running?: CheckKeeper[];
};
const checkersOf = ({ checks, finished = [], running = [] }: Case) =>
  findCheckers(stageWith(checks).checks, { finished, running: new Set(running) }).map(
    ({ keeper, activity }) => `${keeper} ${activity}`,
  );

describe("Проверяющие у задачи", () => {
  // Scenario: workshop/staff / К кубу идут те, кто нужен этапу
  test.each([
    [
      ["command", "judgement"],
      ["kitten waiting", "judge waiting"],
    ],
    [["command"], ["kitten waiting"]],
    [["judgement"], ["judge waiting"]],
    [[], []],
  ] as [CheckKind[], string[]][])("Проверки этапа %j: нужны %j", (checks, needed) => {
    expect(checkersOf({ checks })).toEqual(needed);
  });

  // Scenario: workshop/staff / Котёнок закончил свои проверки
  test("Судья проверял первым: он ушёл, а котёнок остался", () => {
    const checks: CheckKind[] = ["judgement", "command"];
    expect(checkersOf({ checks, finished: [done("judge")] })).toEqual(["kitten waiting"]);
  });

  // Scenario: workshop/staff / Котёнок закончил свои проверки
  test.each([
    [0, ["kitten waiting", "judge waiting"]],
    [2, ["judge waiting"]],
    [1, ["kitten waiting"]],
  ])(
    "Известна одна законченная проверка с номером %i: прежние той же роли тоже кончились",
    (checkIndex, needed) => {
      const checks: CheckKind[] = ["command", "judgement", "command"];
      const keeper = checkIndex === 1 ? "judge" : "kitten";
      expect(checkersOf({ checks, finished: [{ ...done(keeper), checkIndex }] })).toEqual(needed);
    },
  );

  // Scenario: workshop/staff / Обязательная проверка не прошла
  test.each(["failed", "cannotVerify"] as const)("Обязательная проверка: %s", (outcome) => {
    const checks: CheckKind[] = ["command", "command", "judgement"];
    expect(checkersOf({ checks, finished: [done("kitten", outcome)] })).toEqual([]);
  });

  // Scenario: workshop/staff / Не прошла проверка, которая только советует
  test("Проверка только советует: остальные проверки продолжаются", () => {
    const checks: CheckKind[] = ["command", "judgement"];
    const finished = [done("kitten", "failed", true)];
    expect(checkersOf({ checks, finished })).toEqual(["judge waiting"]);
  });

  // Scenario: workshop/stage-progress / Исполнитель по номеру проверки
  test("Кто закончил проверку, неизвестно: никто не уходит", () => {
    const checks: CheckKind[] = ["command", "judgement"];
    expect(checkersOf({ checks, finished: [done(null)] })).toHaveLength(2);
  });
});

describe("Кто проверяет сейчас", () => {
  // Scenario: workshop/staff / Проверка котёнка кончилась, проверка судьи началась
  test("Начались сразу две проверки: проверяют оба", () => {
    expect(checkersOf({ checks: ["command", "judgement"], running: ["judge", "kitten"] })).toEqual([
      "kitten checking",
      "judge checking",
    ]);
  });

  // Scenario: workshop/staff / К кубу идут те, кто нужен этапу
  test("Проверяет судья, которого нет в настройках этапа: к кубу он не идёт", () => {
    expect(checkersOf({ checks: ["command"], running: ["judge"] })).toEqual(["kitten waiting"]);
  });
});
