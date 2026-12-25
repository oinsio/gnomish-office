import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

const keys: Record<string, string> = {
  Enter: "Enter",
  Esc: "Escape",
  "стрелку вниз": "ArrowDown",
};

Given("открыта главная страница", async ({ site }) => {
  await site.openMainPage();
});

Given("открыта страница настроек", async ({ page, site }) => {
  // Если страница уже открыта, человек переходит с неё, и браузер запоминает этот переход.
  if (site.isOpen()) await site.openSettings();
  else await site.visit("/settings");
  await expect(page).toHaveURL(/\/settings$/);
});

When("человек открывает адрес {value}", async ({ site }, path: string) => {
  await site.visit(path);
});

When("человек обновляет страницу", async ({ page }) => {
  await page.reload();
});

When("человек переходит в настройки", async ({ site }) => {
  await site.openSettings();
});

When("человек нажимает {value}", async ({ page }, name: string) => {
  const key = keys[name];
  if (!key) throw new Error(`Неизвестная клавиша «${name}»`);
  await page.keyboard.press(key);
});

When("человек нажимает «Назад» на странице", async ({ page }) => {
  await page.getByRole("button", { name: /^(Назад|Back)$/ }).click();
});

When("человек нажимает «Назад» в браузере", async ({ page }) => {
  await page.goBack();
});

When("человек нажимает на пустое место страницы", async ({ page }) => {
  await page.mouse.click(5, 5);
});

Then("открыта главная страница", async ({ page, site }) => {
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(site.factoryRow).toBeVisible();
});

Then("открыта страница настроек", async ({ page, site }) => {
  await expect(page).toHaveURL(/\/settings$/);
  await expect(site.heading).toHaveText("Настройки");
});

Then("на странице есть список языков", async ({ site }) => {
  await expect(site.languageRow).toBeVisible();
});

Then("на странице есть состояние связи", async ({ page }) => {
  await expect(page.getByRole("status")).toHaveText("Связь есть");
});

Then("на странице нет списка фабрик", async ({ site }) => {
  await expect(site.factoryRow).toHaveCount(0);
});

Then("страница не сдвинулась", async ({ page }) => {
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
