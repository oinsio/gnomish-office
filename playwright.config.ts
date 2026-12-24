import { defineConfig, devices } from "@playwright/test";
import { defineBddProject } from "playwright-bdd";

/** Сценарии из спецификаций и то, что видно только в настоящем браузере. */
export default defineConfig({
  fullyParallel: true,
  forbidOnly: true,
  reporter: "line",
  use: { ...devices["Desktop Chrome"], locale: "ru-RU", trace: "retain-on-failure" },
  projects: [
    { name: "browser", testDir: "tests/browser" },
    // Сценарии из спецификаций. Файлы для них готовит `npm run check:scenarios`.
    defineBddProject({
      name: "scenarios",
      featuresRoot: ".features-gen/features",
      features: ".features-gen/features/**/*.feature",
      // Метку получают исключения и сценарии, до которых работа ещё не дошла.
      tags: "not @skipped",
      steps: "tests/acceptance/**/*.ts",
      // Одна фраза в GIVEN создаёт положение дел, а в THEN проверяет его. Код у них разный.
      matchKeywords: true,
      outputDir: ".features-gen/tests",
    }),
  ],
});
