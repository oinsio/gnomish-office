import type { JSONReport } from "@playwright/test/reporter";
import { expect, test } from "vitest";
import { findFailed } from "./browser-results.ts";

const spec = (title: string, ok: boolean, projectName = "scenarios") => ({
  title,
  ok,
  tests: [{ projectName }],
});
const suite = (title: string, specs: object[], suites: object[] = []) => ({ title, specs, suites });

/** Отчёт Playwright, в котором оставлено только то, что нужно для поиска упавших сценариев. */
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
              [suite("Занятый порт", [spec("Example #1", true), spec("Example #2", false)])],
            ),
          ],
        ),
      ],
    ),
    suite("settings.spec.ts", [spec("Человек выбирает английский", false, "browser")]),
  ],
} as unknown as JSONReport;

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("Среди упавших есть сценарий с таблицей, а тестов без сценария нет", () => {
  expect(findFailed(report)).toEqual([
    { capability: "app/launch", name: "Обычный запуск" },
    { capability: "app/launch", name: "Занятый порт" },
  ]);
});
