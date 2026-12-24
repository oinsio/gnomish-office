import { expect, type Page } from "@playwright/test";
import { Given, Then, When } from "../human.ts";

const settingsTitle = "Настройки";

/** Действия из таблиц примеров. */
const actions: Record<string, (page: Page) => Promise<unknown>> = {
  "нажимает Esc": (page) => page.keyboard.press("Escape"),
  "нажимает «Назад» на странице": (page) => page.getByRole("button", { name: "Назад" }).click(),
  "нажимает «Назад» в браузере": (page) => page.goBack(),
  "нажимает на строку списка ещё раз": (page) =>
    page.getByRole("button", { name: /^Фабрика: / }).click(),
  "нажимает на пустое место страницы": (page) => page.mouse.click(5, 5),
};

When(/^(?:он|человек) делает `(.+)`$/, async ({ page }, name: string) => {
  const act = actions[name];
  if (!act) throw new Error(`Неизвестное действие «${name}»`);
  await act(page);
});

Given("приложение работает по адресу {value}", async ({ human }, _address: string) => {
  await human.visit();
});

Given(
  "открыта фабрика {value}, и человек перешёл с неё в настройки",
  async ({ human }, name: string) => {
    human.addFactories([name, "weather"]);
    await human.visit();
    await human.chooseFactory(name);
    await human.openSettings();
    await expect(human.heading).toHaveText(settingsTitle);
  },
);

Given("на странице настроек открыт список языков", async ({ human }) => {
  await human.visit("/settings");
  await human.languageRow.click();
  await expect(human.list).toBeVisible();
});

When("человек нажимает кнопку с шестерёнкой", async ({ human }) => {
  await human.openSettings();
});

When("человек нажимает Esc", async ({ page }) => {
  await page.keyboard.press("Escape");
});

When("человек открывает или обновляет {value}", async ({ human, page }, address: string) => {
  await human.visit(new URL(address).pathname);
  await expect(human.heading).toHaveText(settingsTitle);
  await page.reload();
});

Then(
  "открыта страница с заголовком «Настройки», списком языков и состоянием связи",
  async ({ human, page }) => {
    await expect(human.heading).toHaveText(settingsTitle);
    await expect(human.languageRow).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("Связь есть");
  },
);

Then("списка фабрик на ней нет", async ({ human }) => {
  await expect(human.factoryRow).toHaveCount(0);
});

Then("он видит страницу настроек", async ({ human }) => {
  await expect(human.heading).toHaveText(settingsTitle);
});

Then("список закрыт, а страница настроек остаётся открытой", async ({ human }) => {
  await expect(human.list).toHaveCount(0);
  await expect(human.heading).toHaveText(settingsTitle);
});
