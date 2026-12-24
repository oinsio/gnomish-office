import { expect } from "@playwright/test";
import { Given, Then, When } from "../human.ts";

const keys: Record<string, string> = {
  Enter: "Enter",
  Esc: "Escape",
  "стрелку вниз": "ArrowDown",
};

Given("приложение работает", async ({ human }) => {
  await human.startApplication();
});

Given("открыта главная страница", async ({ human }) => {
  await human.openMainPage();
});

Given("открыта страница настроек", async ({ human, page }) => {
  // Если страница уже открыта, человек переходит с неё, и браузер запоминает этот переход.
  if (human.isPageOpen()) await human.openSettings();
  else await human.visit("/settings");
  await expect(page).toHaveURL(/\/settings$/);
});

When("человек открывает адрес {value}", async ({ human }, path: string) => {
  await human.visit(path);
});

When("человек обновляет страницу", async ({ page }) => {
  await page.reload();
});

When("человек переходит в настройки", async ({ human }) => {
  await human.openSettings();
});

When("человек нажимает {value}", async ({ page }, name: string) => {
  const key = keys[name];
  if (!key) throw new Error(`Неизвестная клавиша «${name}»`);
  await page.keyboard.press(key);
});

When("человек нажимает «Назад» на странице", async ({ page }) => {
  await page.getByRole("button", { name: "Назад" }).click();
});

When("человек нажимает «Назад» в браузере", async ({ page }) => {
  await page.goBack();
});

When("человек нажимает на пустое место страницы", async ({ page }) => {
  await page.mouse.click(5, 5);
});

Then("открыта главная страница", async ({ human, page }) => {
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(human.factoryRow).toBeVisible();
});

Then("открыта страница настроек", async ({ human, page }) => {
  await expect(page).toHaveURL(/\/settings$/);
  await expect(human.heading).toHaveText("Настройки");
});

Then("страница показывает {text}", async ({ page }, text: string) => {
  await expect(page.getByText(text, { exact: true })).toBeVisible();
});

Then("на странице есть список языков", async ({ human }) => {
  await expect(human.languageRow).toBeVisible();
});

Then("на странице есть состояние связи", async ({ page }) => {
  await expect(page.getByRole("status")).toHaveText("Связь есть");
});

Then("на странице нет списка фабрик", async ({ human }) => {
  await expect(human.factoryRow).toHaveCount(0);
});

Then("страница не сдвинулась", async ({ page }) => {
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
