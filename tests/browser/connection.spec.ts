import { rmSync } from "node:fs";
import { expect, factoryRow, options, serve, test } from "./office-page.ts";

// Scenario: app/connection / Связь установлена
test("Связь установлена", async ({ page, office }) => {
  await page.goto(office.address);
  await expect(page.getByText("Gnomish Office", { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Связь есть");
});

// Scenario: app/connection / Приложение завершилось
test("Приложение завершилось", async ({ page, office }) => {
  await page.goto(office.address);
  await expect(page.getByRole("status")).toHaveText("Связь есть");
  await office.stop();
  await expect(page.getByRole("status")).toContainText("Связи нет", { timeout: 5500 });
  await expect(page.getByRole("status")).toContainText("npx github:oinsio/gnomish-office");
});

// Scenario: app/connection / Приложение запустили снова
test("Приложение запустили снова", async ({ page, office }) => {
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
  await expect(options(page)).toHaveText(["bakery", "weather"]);
});

test.describe("Сто фабрик", () => {
  const names = Array.from({ length: 100 }, (_, index) => `shop-${100 + index}`);
  test.use({ paths: names.map((name) => serve(name)) });

  // Scenario: app/connection / Открытие страницы со ста фабриками
  test("Открытие страницы со ста фабриками", async ({ page, office }) => {
    const openedAt = Date.now();
    await page.goto(office.address);
    await factoryRow(page).click();
    await expect(options(page)).toHaveText(names);
    expect(Date.now() - openedAt).toBeLessThan(5000);
  });
});

test.describe("Список меняется на открытой странице", () => {
  test.use({ paths: [serve("bakery")] });

  // Scenario: observation/factory-discovery / Фабрика появилась при открытой странице
  test("Фабрика появилась при открытой странице", async ({ page, office }) => {
    await page.goto(office.address);
    await factoryRow(page).click();
    await expect(options(page)).toHaveText(["bakery"]);
    office.computer.create([serve("weather")]);
    await expect(options(page)).toHaveText(["bakery", "weather"], { timeout: 2000 });
  });

  test("Папка фабрик исчезла и появилась снова", async ({ page, office }) => {
    await page.goto(office.address);
    rmSync(office.computer.at(".gnomish"), { recursive: true });
    await expect(page.getByText("папка не найдена")).toBeVisible();
    office.computer.create([serve("bakery")]);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("bakery");
  });
});
