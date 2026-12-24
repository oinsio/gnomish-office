import { expect } from "@playwright/test";
import { Given, Then, When } from "../human.ts";

/** Заданное число фабрик. Последняя всегда `weather`, и только в её имени есть буквы `wea`. */
const factoryNames = (count: number) => [
  ...Array.from({ length: count - 1 }, (_, index) => `shop-${100 + index}`),
  "weather",
];

Given("открыта главная страница", async ({ human }) => {
  human.addFactories(["bakery"]);
  await human.visit();
});

Given(
  "в списке фабрик есть {value} и {value}, выбрана {value}",
  async ({ human }, first: string, second: string, chosen: string) => {
    human.addFactories([first, second]);
    await human.visit();
    await human.chooseFactory(chosen);
  },
);

Given("выбрана фабрика {value}, и список фабрик открыт", async ({ human }, name: string) => {
  human.addFactories([name, "weather"]);
  await human.visit();
  await human.chooseFactory(name);
  await human.factoryRow.click();
});

Given("выбрана фабрика {value}, список свёрнут", async ({ human }, name: string) => {
  human.addFactories([name, "weather"]);
  await human.visit();
  await human.chooseFactory(name);
});

Given(/^найдено `?(\d+)`? фабрик$/, async ({ human }, count: string) => {
  human.addFactories(factoryNames(Number(count)));
  await human.visit();
});

Given(
  "открыт список из {int} фабрик, и только в имени {value} есть буквы {value}",
  async ({ human }, count: number, _name: string, _letters: string) => {
    human.addFactories(factoryNames(count));
    await human.visit();
    await human.factoryRow.click();
  },
);

Given(
  "открыт список из {int} фабрик, и ни в одном имени нет букв {value}",
  async ({ human }, count: number, _letters: string) => {
    human.addFactories(factoryNames(count));
    await human.visit();
    await human.factoryRow.click();
  },
);

Given(
  "открыт список из {int} фабрик, фокус стоит в поле поиска",
  async ({ human }, count: number) => {
    human.addFactories(factoryNames(count));
    await human.visit();
    await human.factoryRow.click();
    await expect(human.search).toBeFocused();
  },
);

Given(
  "открыт список из {int} фабрик, в поле поиска введено {value}",
  async ({ human }, count: number, typed: string) => {
    human.addFactories(factoryNames(count));
    await human.visit();
    await human.factoryRow.click();
    await human.search.pressSequentially(typed);
  },
);

Given("список фабрик открыт, фокус стоит на {value}", async ({ human, page }, name: string) => {
  human.addFactories(["bakery", name]);
  await human.visit();
  await human.factoryRow.click();
  await page.keyboard.press("ArrowDown");
  await expect(human.option(name)).toBeFocused();
});

When("на компьютере появляется фабрика проекта {value}", async ({ human }, name: string) => {
  human.addFactories([name]);
});

When("фабрика {value} исчезает", async ({ human }, name: string) => {
  human.removeFactory(name);
});

Then("открыта главная страница с фабрикой {value}", async ({ human }, name: string) => {
  await expect(human.heading).toHaveText(name);
  await expect(human.factoryRow).toContainText(name);
});
