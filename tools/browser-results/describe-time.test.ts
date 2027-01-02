import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { BrowserTest } from "./browser-results.ts";
import { describeTime } from "./describe-time.ts";

// Сами эти тесты тоже выполняет GitHub, а сообщение зависит от того, где идёт проверка.
beforeEach(() => vi.stubEnv("GITHUB_ACTIONS", undefined));
afterEach(() => vi.unstubAllEnvs());

const second = 1000;
const minute = 60 * second;

/** Выполненный сценарий возможности `app/bell`. */
const bell = (name: string, durationMs: number): BrowserTest => ({
  name: `app/bell / ${name}`,
  scenario: { capability: "app/bell", name },
  isFailed: false,
  isExecuted: true,
  durationMs,
});

/** Выполненный тест из `tests/browser`. */
const withoutScenario = (durationMs: number): BrowserTest => ({
  name: "door.spec.ts / Дверь открыта",
  isFailed: false,
  isExecuted: true,
  durationMs,
});

// Scenario: tooling/check-layers / Названы самые долгие сценарии
test("Названы самые долгие сценарии: их меньше пяти, и названы все", () => {
  const tests = [bell("Тишина", 2 * second), bell("Звонок", 90 * second)];
  expect(describeTime(tests)).toBe(
    "Тесты в браузере вместе работали 2 мин\n" +
      "Долгий сценарий: app/bell / Звонок, 90 с\n" +
      "Долгий сценарий: app/bell / Тишина, 2 с\n",
  );
});

// Scenario: tooling/check-layers / Названы самые долгие сценарии
test("Названы самые долгие сценарии: время строк таблицы примеров сложено", () => {
  const tests = [bell("Тишина", 50 * second), bell("Звонок", 30 * second), bell("Звонок", minute)];
  expect(describeTime(tests)).toContain("Долгий сценарий: app/bell / Звонок, 90 с\n");
});

// Scenario: tooling/check-layers / Названы самые долгие сценарии
test("Названы самые долгие сценарии: ни один тест не выполнен, и о времени ничего не сказано", () => {
  expect(describeTime([])).toBe("");
});

// Scenario: tooling/check-layers / Названы самые долгие сценарии
test("Названы самые долгие сценарии: тест без сценария входит только в общее время", () => {
  const tests = [bell("Звонок", 90 * second), withoutScenario(2 * minute)];
  expect(describeTime(tests)).toBe(
    "Тесты в браузере вместе работали 4 мин\nДолгий сценарий: app/bell / Звонок, 90 с\n",
  );
});

// Scenario: tooling/check-layers / Набор стал медленным
test.each([
  ["ровно 45 минут", 45 * minute, "Тесты в браузере вместе работали 45 мин"],
  [
    "45 минут и одна секунда",
    45 * minute + second,
    "Тесты в браузере вместе работали 46 мин, а предел 45 мин. Ускорь самые долгие сценарии",
  ],
])("Набор стал медленным: %s", (_case, durationMs, expected) => {
  expect(describeTime([withoutScenario(durationMs)])).toBe(`${expected}\n`);
});

// Scenario: tooling/check-layers / Набор стал медленным
test("Набор стал медленным: на странице проверки GitHub это видно как предупреждение", () => {
  vi.stubEnv("GITHUB_ACTIONS", "true");
  expect(describeTime([bell("Звонок", 46 * minute)])).toBe(
    "::warning::Тесты в браузере вместе работали 46 мин, а предел 45 мин. Ускорь самые долгие сценарии\n" +
      "Долгий сценарий: app/bell / Звонок, 2760 с\n",
  );
});
