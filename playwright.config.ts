import { defineConfig, devices } from "@playwright/test";
import { defineBddProject } from "playwright-bdd";

/** Главные пути человека в настоящем браузере. Границы и мелкие случаи проверяют быстрые тесты. */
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
      steps: "tests/acceptance/**/*.ts",
      // Одна фраза в GIVEN создаёт положение дел, а в THEN проверяет его. Код у них разный.
      matchKeywords: true,
      outputDir: ".features-gen/tests",
    }),
  ],
});
