import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

const keys: Record<string, string> = {
  Enter: "Enter",
  Esc: "Escape",
  "стрелку вниз": "ArrowDown",
  пробел: "Space",
};

Given("открыта главная страница", async ({ site }) => {
  await site.openMainPage();
});

Given("открыта страница настроек", async ({ page, site }) => {
  // Если страница уже открыта, человек переходит с неё, и браузер запоминает этот переход.
  await site.enterSettings();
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

/** Кнопки, которые бывают и на английской странице. */
const otherNames: Record<string, RegExp> = { Назад: /^(Назад|Back)$/ };

When("человек нажимает {text} на странице", async ({ page }, name: string) => {
  const named = { name: otherNames[name] ?? name, exact: true };
  await page.getByRole("button", named).or(page.getByRole("link", named)).click();
});

When(
  "человек переходит клавишей {value} к кнопке {text} и нажимает {value}",
  async ({ page, site }, tab: string, name: string, key: string) => {
    expect(tab).toBe("Tab");
    await site.tabTo(page.getByRole("button", { name, exact: true }));
    await page.keyboard.press(key);
  },
);

/** Сценарий обещает, что за это время ничего не изменится, поэтому его нужно выждать. */
When("проходит {seconds}", ({ page }, delay: number) => page.waitForTimeout(delay));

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

Then("на странице есть кнопка {text}", async ({ page }, name: string) => {
  await expect(page.getByRole("button", { name, exact: true })).toBeEnabled();
});

Then("на странице нет кнопки {text}", async ({ page }, name: string) => {
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
});

Then("кнопка {text} недоступна", async ({ page }, name: string) => {
  await expect(page.getByRole("button", { name, exact: true })).toBeDisabled();
});

Then(
  "не позже чем через {seconds} кнопка {text} доступна",
  async ({ page }, timeout: number, name: string) => {
    await expect(page.getByRole("button", { name, exact: true })).toBeEnabled({ timeout });
  },
);

Then("на странице есть ссылка {text}", async ({ page }, name: string) => {
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
});

Then("на странице нет ссылки {text}", async ({ page }, name: string) => {
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
});
