import type { Page } from "@playwright/test";
import { chooseFactory, expect, factoryRow, heading, serve, test } from "./office-page.ts";

test.use({ paths: [serve("bakery"), serve("weather")] });

const gear = (page: Page) => page.getByRole("button", { name: "Настройки" });
const languageRow = (page: Page) => page.getByRole("button", { name: /^Язык: / });

async function chooseEnglish(page: Page) {
  await languageRow(page).click();
  await page.getByRole("option", { name: "English" }).click();
}

// Scenario: ui/settings-page / Человек открывает настройки
test("Человек открывает настройки", async ({ page, office }) => {
  await page.goto(office.address);
  await gear(page).click();
  await expect(heading(page)).toHaveText("Настройки");
  await expect(languageRow(page)).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Связь есть");
  await expect(factoryRow(page)).toHaveCount(0);
});

// Scenario: ui/settings-page / Настройки открыли по адресу
test("Настройки открыли по адресу", async ({ page, office }) => {
  await page.goto(`${office.address}/settings`);
  await expect(heading(page)).toHaveText("Настройки");
  await page.reload();
  await expect(heading(page)).toHaveText("Настройки");
});

const returns: [string, (page: Page) => Promise<unknown>][] = [
  ["нажимает «Назад» на странице", (page) => page.getByRole("button", { name: "Назад" }).click()],
  ["нажимает «Назад» в браузере", (page) => page.goBack()],
  ["нажимает Esc", (page) => page.keyboard.press("Escape")],
];
for (const [action, goBack] of returns) {
  // Scenario: ui/settings-page / Человек возвращается к фабрике
  test(`Человек возвращается к фабрике: ${action}`, async ({ page, office }) => {
    await page.goto(office.address);
    await chooseFactory(page, "bakery");
    await gear(page).click();
    await expect(heading(page)).toHaveText("Настройки");
    await goBack(page);
    await expect(heading(page)).toHaveText("bakery");
  });
}

// Scenario: ui/interface-language / Человек выбирает английский
test("Человек выбирает английский", async ({ page, office }) => {
  await page.goto(office.address);
  await chooseFactory(page, "bakery");
  await gear(page).click();
  await chooseEnglish(page);
  await expect(heading(page)).toHaveText("Settings");
  await expect(page.getByRole("status")).toHaveText("Connected");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Gnomish Office: live workshop");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(heading(page)).toHaveText("bakery");
});

// Scenario: ui/interface-language / Язык запомнился
test("Язык запомнился", async ({ page, office }) => {
  await page.goto(`${office.address}/settings`);
  await chooseEnglish(page);
  await page.reload();
  await expect(heading(page)).toHaveText("Settings");
});
