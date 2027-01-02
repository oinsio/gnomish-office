import { expect, test } from "vitest";
import type { BrowserTest } from "./browser-results.ts";
import { describeStop } from "./describe-stop.ts";

const failed: BrowserTest = {
  name: "app/bell / Звонок",
  isFailed: true,
  isExecuted: true,
  durationMs: 0,
};
const notExecuted: BrowserTest = {
  name: "app/bell / Звонок",
  isFailed: false,
  isExecuted: false,
  durationMs: 0,
};

// Scenario: tooling/check-layers / Сломано общее
test("Сломано общее: упали 19 тестов, выполнены все, и об остановке ничего не сказано", () => {
  expect(describeStop(Array(19).fill(failed))).toBe("");
});

// Scenario: tooling/check-layers / Сломано общее
test("Сломано общее: после 20 падений остался невыполненный тест", () => {
  expect(describeStop([...Array(20).fill(failed), notExecuted])).toBe(
    "Проверка остановлена после 20 падений, поэтому часть сценариев не выполнена\n",
  );
});
