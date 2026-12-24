import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

Given("открыт список фабрик", async ({ site }) => {
  await site.openFactories();
});

Given("открыт список языков", async ({ site }) => {
  if (!site.isOpen()) await site.visit("/settings");
  await site.languageRow.click();
  await expect(site.list).toBeVisible();
});

Given("список закрыт", async ({ site }) => {
  await expect(site.list).toHaveCount(0);
});

Given("фокус стоит в поле поиска", async ({ site }) => {
  await expect(site.search).toBeFocused();
});

Given("фокус стоит на варианте {value}", async ({ site }, name: string) => {
  await site.option(name).focus();
});

Given("в поле поиска написано {value}", async ({ site }, text: string) => {
  await site.search.pressSequentially(text);
});

When("человек открывает список фабрик", async ({ site }) => {
  await site.openFactories();
});

When("человек выбирает в списке {value}", async ({ site }, name: string) => {
  await site.option(name).click();
});

When("человек вводит в поиск {value}", async ({ site }, text: string) => {
  await site.search.pressSequentially(text);
});

When("человек прокручивает список до конца", async ({ page, site }) => {
  await site.list.hover();
  await page.mouse.wheel(0, 5000);
  await expect(site.options.last()).toBeInViewport({ ratio: 1 });
  // Список уже прокручен до конца. Лишняя прокрутка не должна сдвинуть страницу.
  await page.mouse.wheel(0, 5000);
});

When("человек нажимает на строку списка ещё раз", async ({ site }) => {
  await site.factoryRow.click();
});

When("фокус переходит на строку списка", async ({ site }) => {
  await site.factoryRow.focus();
});

/** Новая страница открывается, и фокус на ней ещё нигде не стоит. */
When("человек клавишей Tab доходит до списка фабрик", async ({ page, site }) => {
  await page.reload();
  await expect(site.factoryRow).toBeVisible();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(site.factoryRow).toBeFocused();
});

Then("список открыт", async ({ site }) => {
  await expect(site.list).toBeVisible();
});

Then("список закрыт", async ({ site }) => {
  await expect(site.list).toHaveCount(0);
});

Then("поле поиска показано", async ({ site }) => {
  await expect(site.search).toBeInViewport({ ratio: 1 });
});

Then("поле поиска не показано", async ({ site }) => {
  await expect(site.list).toBeVisible();
  await expect(site.search).toHaveCount(0);
});

Then("в поле поиска написано {value}", async ({ site }, text: string) => {
  await expect(site.search).toHaveValue(text);
});

Then("в списке осталось только {value}", async ({ site }, name: string) => {
  await expect(site.options).toHaveText([name]);
});

Then("в списке нет вариантов", async ({ site }) => {
  await expect(site.list).toBeAttached();
  await expect(site.options).toHaveCount(0);
});

Then("в списке есть {value}", async ({ site }, name: string) => {
  await expect(site.option(name)).toBeVisible();
});

Then("в списке нет {value}", async ({ site }, name: string) => {
  await expect(site.option(name)).toHaveCount(0);
});

Then("в списке остался один вариант", async ({ site }) => {
  await expect(site.options).toHaveCount(1);
});

Then("в списке по порядку стоят {values}", async ({ site }, names: string[]) => {
  await expect(site.options).toHaveText(names);
});

Then("в списке отмечено только {value}", async ({ page, site }, name: string) => {
  if (await site.list.isHidden()) await site.openFactories();
  await expect(page.getByRole("option", { selected: true })).toHaveText([name]);
});

const optionNumbers: Record<string, number> = { первый: 0, второй: 1 };

Then(
  /^(первый|второй) вариант называет (.+)$/,
  async ({ application, site }, which: string, values: string) => {
    const option = site.options.nth(optionNumbers[which] ?? Number.NaN);
    for (const [, name = ""] of values.matchAll(/`([^`]*)`/g)) {
      await expect(option).toContainText(application.real(name));
    }
  },
);

Then("видна последняя фабрика", async ({ site }) => {
  await expect(site.options.last()).toBeInViewport({ ratio: 1 });
});

Then("в строке списка написано {text}", async ({ site }, text: string) => {
  await expect(site.factoryRow).toContainText(text);
});

Then("фокус стоит на строке списка", async ({ site }) => {
  await expect(site.factoryRow).toBeFocused();
});

Then("программа чтения с экрана называет строку {text}", async ({ site }, name: string) => {
  await expect(site.factoryRow).toBeFocused();
  await expect(site.factoryRow).toHaveAccessibleName(name);
});

Then("программа чтения с экрана сообщает, что список свёрнут", async ({ site }) => {
  await expect(site.factoryRow).toHaveAttribute("aria-expanded", "false");
});
