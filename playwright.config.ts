import { defineConfig, devices } from "@playwright/test";

/** Главные пути человека в настоящем браузере. Границы и мелкие случаи проверяют быстрые тесты. */
export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  forbidOnly: true,
  reporter: "line",
  use: { ...devices["Desktop Chrome"], locale: "ru-RU", trace: "retain-on-failure" },
});
