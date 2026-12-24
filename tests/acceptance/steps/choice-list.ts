import { expect } from "@playwright/test";
import { Then, When } from "../human.ts";

When("человек открывает список фабрик", async ({ human }) => {
  await human.factoryRow.click();
});

When("человек открывает список и выбирает {value}", async ({ human }, name: string) => {
  await human.chooseFactory(name);
});

When("человек открывает список и прокручивает его до конца", async ({ human, page }) => {
  await human.factoryRow.click();
  await human.list.hover();
  await page.mouse.wheel(0, 5000);
  await expect(human.options.last()).toBeInViewport({ ratio: 1 });
  // Список уже прокручен до конца. Лишняя прокрутка не должна сдвинуть страницу.
  await page.mouse.wheel(0, 5000);
});

When("человек вводит в поле поиска {value}", async ({ human }, text: string) => {
  await human.search.pressSequentially(text);
});

When("человек вводит {value}, нажимает стрелку вниз и Enter", async ({ page }, text: string) => {
  await page.keyboard.type(text);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
});

When("фокус переходит на строку списка", async ({ human }) => {
  await human.factoryRow.focus();
});

Then("поле поиска {value}", async ({ human }, state: string) => {
  await expect(human.list).toBeVisible();
  await expect(human.search).toHaveCount({ показано: 1, "не показано": 0 }[state] ?? Number.NaN);
});

Then("поле поиска остаётся на месте", async ({ human }) => {
  await expect(human.search).toBeVisible();
});

Then("в списке осталась только {value}", async ({ human }, name: string) => {
  await expect(human.options).toHaveText([name]);
});

Then("в списке появилась {value}", async ({ human }, name: string) => {
  await expect(human.option(name)).toBeVisible();
});

Then("список пуст, и в нём написано «Ничего не найдено»", async ({ human, page }) => {
  await expect(human.options).toHaveCount(0);
  await expect(page.getByText("Ничего не найдено")).toBeVisible();
});

Then("он видит последнюю фабрику и поле поиска", async ({ human }) => {
  await expect(human.options.last()).toBeInViewport({ ratio: 1 });
  await expect(human.search).toBeInViewport({ ratio: 1 });
});

Then("сама страница не сдвинулась", async ({ page }) => {
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

Then("список закрыт, и в его строке написано {value}", async ({ human }, name: string) => {
  await expect(human.list).toHaveCount(0);
  await expect(human.factoryRow).toContainText(name);
});

Then("список закрыт, и по-прежнему выбрана {value}", async ({ human }, name: string) => {
  await expect(human.list).toHaveCount(0);
  await expect(human.factoryRow).toContainText(name);
  await expect(human.heading).toHaveText(name);
});

Then("выбрана фабрика {value}, список закрыт", async ({ human }, name: string) => {
  await expect(human.heading).toHaveText(name);
  await expect(human.list).toHaveCount(0);
});

Then("фокус стоит на строке списка", async ({ human }) => {
  await expect(human.factoryRow).toBeFocused();
});

Then(
  /^программе чтения с экрана доступны слова «(.+)» и то, что список свёрнут$/,
  async ({ page }, name: string) => {
    await expect(page.getByRole("button", { name, exact: true, expanded: false })).toBeFocused();
  },
);

Then("список открыт, в поле поиска по-прежнему {value}", async ({ human }, text: string) => {
  await expect(human.list).toBeVisible();
  await expect(human.search).toHaveValue(text);
});

Then(
  "список открыт без {value}, а фокус стоит на строке списка",
  async ({ human }, name: string) => {
    await expect(human.option(name)).toHaveCount(0);
    await expect(human.list).toBeVisible();
    await expect(human.factoryRow).toBeFocused();
  },
);
