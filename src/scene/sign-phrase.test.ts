import { expect, test } from "vitest";
import { choosePhrase } from "./sign-phrase.ts";

const phrases = { "1": "Первая", "2": "Вторая", "3": "Третья" };

// Scenario: scene/status-sign / Первая фраза набора
test.each([
  ["самое малое число", phrases, 0, 1],
  ["середина", phrases, 0.5, 2],
  ["самое большое число, чуть меньше единицы", phrases, 0.999999, 3],
  ["одна фраза, малое число", { "1": "Она" }, 0, 1],
  ["одна фраза, большое число", { "1": "Она" }, 0.999999, 1],
  ["фраза не с первым номером", { "4": "Она" }, 0.3, 4],
])("Случай выбирает фразу: %s", (_case, known, chance, number) => {
  expect(choosePhrase(known, () => chance)).toBe(number);
});
