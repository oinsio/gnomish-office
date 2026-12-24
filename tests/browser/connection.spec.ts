import { rmSync } from "node:fs";
import { expect, factoryRow, optionNames, serve, test } from "./office-page.ts";

// Scenario: app/connection / Приложение запустили снова
test("Приложение запустили снова: после долгого перерыва", async ({ page, office }) => {
  await page.clock.install();
  await page.goto(office.address);
  await expect(page.getByRole("status")).toHaveText("Связь есть");
  await office.stop();
  await page.clock.runFor(20_000);
  await expect(page.getByRole("status")).toContainText("Связи нет");
  office.computer.create([serve("weather")]);
  await office.start();
  await expect(page.getByRole("status")).toHaveText("Связь есть", { timeout: 5000 });
  await factoryRow(page).click();
  await expect(optionNames(page)).toHaveText(["bakery", "weather"]);
});

test.describe("Список меняется на открытой странице", () => {
  test.use({ paths: [serve("bakery")] });

  test("Папка фабрик исчезла и появилась снова", async ({ page, office }) => {
    await page.goto(office.address);
    rmSync(office.computer.at(".gnomish"), { recursive: true });
    await expect(page.getByText("папка не найдена")).toBeVisible();
    office.computer.create([serve("bakery")]);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("bakery");
  });
});
