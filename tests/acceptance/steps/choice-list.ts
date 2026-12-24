import { expect } from "@playwright/test";
import { Given, Then, When } from "../human.ts";

Given("открыт список фабрик", async ({ human }) => {
  await human.openMainPage();
  await human.factoryRow.click();
  await expect(human.list).toBeVisible();
});

Given("открыт список языков", async ({ human }) => {
  await human.languageRow.click();
  await expect(human.list).toBeVisible();
});

Given("список закрыт", async ({ human }) => {
  await expect(human.list).toHaveCount(0);
});

Given("фокус стоит в поле поиска", async ({ human }) => {
  await expect(human.search).toBeFocused();
});

Given("фокус стоит на варианте {value}", async ({ human }, name: string) => {
  await human.option(name).focus();
});

Given("в поле поиска написано {value}", async ({ human }, text: string) => {
  await human.search.pressSequentially(text);
});

When("человек открывает список фабрик", async ({ human }) => {
  await human.openMainPage();
  await human.factoryRow.click();
});

When("человек выбирает в списке {value}", async ({ human }, name: string) => {
  await human.chooseInList(name);
});

When("человек вводит в поиск {value}", async ({ human }, text: string) => {
  await human.search.pressSequentially(text);
});

When("человек прокручивает список до конца", async ({ human, page }) => {
  await human.list.hover();
  await page.mouse.wheel(0, 5000);
  await expect(human.options.last()).toBeInViewport({ ratio: 1 });
  // Список уже прокручен до конца. Лишняя прокрутка не должна сдвинуть страницу.
  await page.mouse.wheel(0, 5000);
});

When("человек нажимает на строку списка ещё раз", async ({ human }) => {
  await human.factoryRow.click();
});

When("фокус переходит на строку списка", async ({ human }) => {
  await human.factoryRow.focus();
});

Then("список открыт", async ({ human }) => {
  await expect(human.list).toBeVisible();
});

Then("список закрыт", async ({ human }) => {
  await expect(human.list).toHaveCount(0);
});

Then("поле поиска показано", async ({ human }) => {
  await expect(human.search).toBeInViewport({ ratio: 1 });
});

Then("поле поиска не показано", async ({ human }) => {
  await expect(human.list).toBeVisible();
  await expect(human.search).toHaveCount(0);
});

Then("в поле поиска написано {value}", async ({ human }, text: string) => {
  await expect(human.search).toHaveValue(text);
});

Then("в списке осталось только {value}", async ({ human }, name: string) => {
  await expect(human.options).toHaveText([name]);
});

Then("в списке нет вариантов", async ({ human }) => {
  await expect(human.list).toBeAttached();
  await expect(human.options).toHaveCount(0);
});

Then("в списке есть {value}", async ({ human }, name: string) => {
  await expect(human.option(name)).toBeVisible();
});

Then("в списке нет {value}", async ({ human }, name: string) => {
  await expect(human.option(name)).toHaveCount(0);
});

Then("видна последняя фабрика", async ({ human }) => {
  await expect(human.options.last()).toBeInViewport({ ratio: 1 });
});

Then("в строке списка написано {text}", async ({ human }, text: string) => {
  await expect(human.factoryRow).toContainText(text);
});

Then("фокус стоит на строке списка", async ({ human }) => {
  await expect(human.factoryRow).toBeFocused();
});

Then("программа чтения с экрана называет строку {text}", async ({ human }, name: string) => {
  await expect(human.factoryRow).toBeFocused();
  await expect(human.factoryRow).toHaveAccessibleName(name);
});

Then("программа чтения с экрана сообщает, что список свёрнут", async ({ human }) => {
  await expect(human.factoryRow).toHaveAttribute("aria-expanded", "false");
});
