import { expect } from "@playwright/test";
import { Given, Then, When } from "../human.ts";

Given("найдены фабрики {value} и {value}", ({ human }, first: string, second: string) => {
  human.addFactory(first);
  human.addFactory(second);
});

Given("найдено {int} фабрик", ({ human }, count: number) => {
  for (let index = 0; index < count; index++) human.addFactory(`shop-${100 + index}`);
});

Given("буквы {value} есть только в имени {value}", ({ human }, letters: string, name: string) => {
  const [replaced = ""] = human.factoryNames();
  human.removeFactory(replaced);
  human.addFactory(name);
  expect(human.factoryNames().filter((known) => known.includes(letters))).toEqual([name]);
});

Given("букв {value} нет ни в одном имени", ({ human }, letters: string) => {
  expect(human.factoryNames().filter((known) => known.includes(letters))).toEqual([]);
});

Given("открыта фабрика {value}", async ({ human }, name: string) => {
  human.addFactory(name);
  await human.openMainPage();
  await human.factoryRow.click();
  await human.chooseInList(name);
  await expect(human.heading).toHaveText(name);
});

When("появляется фабрика {value}", ({ human }, name: string) => {
  human.addFactory(name);
});

When("исчезает фабрика {value}", ({ human }, name: string) => {
  human.removeFactory(name);
});

Then("открыта фабрика {value}", async ({ human }, name: string) => {
  await expect(human.heading).toHaveText(name);
  await expect(human.factoryRow).toContainText(name);
});
