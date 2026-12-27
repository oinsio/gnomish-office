import { expect, type Page } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

const queueOf = (page: Page) => page.getByRole("group", { name: /^(Очередь котят|Kitten queue)$/ });
const coatsIn = (page: Page) => queueOf(page).locator(".coat-name");
const additionsIn = (page: Page) => queueOf(page).locator(".coat-additions button");
const buttonAt = (page: Page, name: string) =>
  queueOf(page).getByRole("button", { name, exact: true });

/** Имя, под которым очереди всех наборов хранятся в браузере. */
const savedName = "coat-orders";

Given(
  "в очереди котят набора {value} стоят {values}",
  ({ savedChoices }, set: string, coats: string[]) =>
    savedChoices.save(savedName, { [set]: coats }),
);

Given(
  "в хранилище браузера в очереди котят набора {value} стоят {values}",
  ({ savedChoices }, set: string, coats: string[]) =>
    savedChoices.save(savedName, { [set]: coats }),
);

Given("в хранилище браузера очередь котят записана числом {value}", ({ savedChoices }, number) =>
  savedChoices.save(savedName, Number(number)),
);

When("человек добавляет в очередь котят {text}", ({ page }, coat: string) =>
  buttonAt(page, `Добавить в очередь: ${coat}`).click(),
);

When("человек переставляет в очереди котят {text} выше", ({ page }, coat: string) =>
  buttonAt(page, `Выше: ${coat}`).click(),
);

When("человек убирает из очереди котят {text}", ({ page }, coat: string) =>
  buttonAt(page, `Убрать из очереди: ${coat}`).click(),
);

/** Окрас, о котором говорят следующие шаги сценария. */
When("человек смотрит на окрас {text} в очереди котят", async ({ page, watchedCoat }, coat) => {
  await expect(coatsIn(page).filter({ hasText: coat })).toBeVisible();
  watchedCoat.name = coat;
});

When(
  "человек переходит клавишей {value} к кнопке добавления окраса {text} и нажимает {value}",
  async ({ page, site }, tab: string, coat: string, key: string) => {
    expect(tab).toBe("Tab");
    await site.tabTo(buttonAt(page, `Добавить в очередь: ${coat}`));
    await page.keyboard.press(key);
  },
);

When(
  "человек открывает страницу настроек и выбирает набор {value}",
  async ({ page, site }, set: string) => {
    await site.enterSettings();
    await page.getByRole("button", { name: /^Набор моделей: / }).click();
    await site.option(set.charAt(0).toUpperCase() + set.slice(1)).click();
  },
);

Then("очередь котят пуста", async ({ page }) => {
  await expect(queueOf(page)).toBeVisible();
  await expect(coatsIn(page)).toHaveCount(0);
});

Then("в очереди котят по порядку стоят {texts}", ({ page }, coats: string[]) =>
  expect(coatsIn(page)).toHaveText(coats),
);

Then("в очередь котят можно добавить по порядку {texts}", ({ page }, coats: string[]) =>
  expect(additionsIn(page)).toHaveText(coats),
);

Then("в очереди окрасов можно выбрать {texts}", ({ page }, coats: string[]) =>
  expect(additionsIn(page)).toHaveText(coats),
);

Then("кнопка {text} у него не работает", ({ page, watchedCoat }, button: string) =>
  expect(buttonAt(page, `${button}: ${watchedCoat.name}`)).toBeDisabled(),
);

Then("программа чтения с экрана находит кнопки {texts}", async ({ page }, names: string[]) => {
  for (const name of names)
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
});
