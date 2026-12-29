import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { type CheckKind, createCheck, findRepeatedStage } from "./pipeline.ts";

const described = {
  kind: "command" as CheckKind | null,
  kindWord: "command",
  comment: null as string | null,
  command: null as string | null,
  givenName: null,
  isAdvisory: false,
  judgement: null,
  settings: [],
};
const labelOf = (named: { comment?: string; command?: string }) =>
  createCheck({ ...described, ...named }).label;

// Scenario: workshop/pipeline / Кто ведёт проверку по её виду
// Scenario: workshop/pipeline / Проверку незнакомого вида никто не ведёт
test.each([
  ["judgement", "judge"],
  ["command", "kitten"],
  ["builtIn", "kitten"],
  ["external", "kitten"],
  ["separate", "kitten"],
  [null, null],
] as const)("Проверку вида %s ведёт %s", (kind, keeper) => {
  expect(createCheck({ ...described, kind }).keeper).toBe(keeper);
});

test("О проверке остаётся известно всё, что сказала фабрика", () => {
  const kept = { ...described, givenName: "build", isAdvisory: true };
  expect(createCheck(kept)).toEqual({
    ...kept,
    label: null,
    keeper: "kitten",
  });
});

describe("Название из комментария", () => {
  // Scenario: workshop/pipeline / Название из комментария
  test.each([
    ["Все тесты проходят", "Все тесты проходят"],
    ["Все тесты проходят.", "Все тесты проходят"],
    ["Все тесты\nпроходят. Иначе\nпопытка сгорает", "Все тесты проходят"],
    ["Проверить:\n\n  - тесты", "Проверить: - тесты"],
    ["Все тесты проходят. Иначе попытка сгорает", "Все тесты проходят"],
    ["Версия 1.18 собирается. Остальное потом", "Версия 1.18 собирается"],
    ["stage.yaml проверен", "stage.yaml проверен"],
    ["  Есть отступ  ", "Есть отступ"],
    [`${"Длинное ".repeat(12)}предложение. Второе`, `${"Длинное ".repeat(12)}предложение`],
    [".", "npm test"],
    ["   ", "npm test"],
    [". Второе предложение", "npm test"],
  ])("Комментарий «%s»", (comment, label) => {
    expect(labelOf({ comment, command: "npm test" })).toBe(label);
  });
});

// Scenario: workshop/pipeline / Название из команды
// Scenario: workshop/pipeline / У проверки нет ни комментария, ни команды
test.each([
  ["\n\nnpm run build\nnpm test", "npm run build"],
  ["  npm test  \n", "npm test"],
  ["   \n  ", null],
  ["", null],
])("Комментария нет, команда %j", (command, label) => {
  expect(labelOf({ command })).toBe(label);
});

// Scenario: workshop/pipeline / Длинная команда
test.each([
  [79, "a".repeat(79)],
  [80, "a".repeat(80)],
  [81, `${"a".repeat(79)}…`],
  [200, `${"a".repeat(79)}…`],
])("Команда длиной %i", (length, label) => {
  expect(labelOf({ command: "a".repeat(length) })).toBe(label);
});

// Scenario: workshop/pipeline / Длинная команда
test("Название из любой команды не длиннее 80 знаков", () => {
  fc.assert(
    fc.property(fc.string({ unit: "grapheme", maxLength: 300 }), (command) => {
      expect([...(labelOf({ command }) ?? "")].length).toBeLessThanOrEqual(80);
    }),
  );
});

test.each([
  [["specify", "deliver"], undefined],
  [["specify", "deliver", "specify"], "specify"],
  [[], undefined],
])("Повтор среди этапов %j", (names, repeated) => {
  expect(findRepeatedStage(names)).toBe(repeated);
});
