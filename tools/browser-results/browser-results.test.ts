import type { JSONReport } from "@playwright/test/reporter";
import { expect, test } from "vitest";
import { findFailed, readTests } from "./browser-results.ts";

const spec = (title: string, ok: boolean, projectName = "scenarios", durationMs = 0) => ({
  title,
  ok,
  tests: [{ projectName, results: [{ duration: durationMs }] }],
});
const suite = (title: string, specs: object[], suites: object[] = []) => ({ title, specs, suites });

/** Отчёт Playwright, в котором оставлено только то, что читает программа. */
const report = {
  suites: [
    suite(
      "app/launch.feature.spec.js",
      [],
      [
        suite(
          "app/launch",
          [],
          [
            suite(
              "Запуск одной командой",
              [spec("Обычный запуск", false), spec("Запуск с ключом", true)],
              [
                suite("Занятый порт", [
                  spec("Example #1", true, "scenarios", 400),
                  spec("Example #2", false),
                ]),
              ],
            ),
          ],
        ),
      ],
    ),
    suite("settings.spec.ts", [spec("Человек выбирает английский", false, "browser", 700)]),
  ],
} as unknown as JSONReport;

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("Среди упавших есть сценарий с таблицей, а тестов без сценария нет", () => {
  expect(findFailed(readTests(report))).toEqual([
    { capability: "app/launch", name: "Обычный запуск" },
    { capability: "app/launch", name: "Занятый порт" },
  ]);
});

// Scenario: tooling/check-layers / Сломано общее
test("Тест, до которого очередь не дошла, не считается ни выполненным, ни упавшим", () => {
  const notReached = {
    title: "Звонок",
    ok: true,
    tests: [{ projectName: "scenarios", results: [] }],
  };
  const stopped = {
    suites: [suite("bell.feature.spec.js", [notReached])],
  } as unknown as JSONReport;
  expect(readTests(stopped)).toMatchObject([{ isExecuted: false, isFailed: false }]);
});

// Scenario: tooling/check-layers / Названы самые долгие сценарии
test("У каждого теста известно, сколько он работал и к какому сценарию относится", () => {
  expect(readTests(report)).toMatchObject([
    { scenario: { name: "Обычный запуск" }, durationMs: 0 },
    { scenario: { name: "Запуск с ключом" }, durationMs: 0 },
    { scenario: { name: "Занятый порт" }, durationMs: 400 },
    { scenario: { name: "Занятый порт" }, durationMs: 0 },
    { scenario: undefined, isExecuted: true, durationMs: 700 },
  ]);
});
