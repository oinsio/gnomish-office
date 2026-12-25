import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import { expect } from "@playwright/test";
import { annaHome, type HumanComputer } from "../human-computer.ts";
import { Given, Then, When } from "../scenario-test.ts";
import type { Site } from "../site.ts";

const placesFile = "/Users/anna/.gnomish-office/search-places.json";
const brokenContent = '{"version":1,"places":["/Vol';

/** Показанные места совпадают с перечисленными, и лишних нет. */
async function expectPlaces(site: Site, computer: HumanComputer, homes: string[]) {
  await site.openMainPage();
  await expect(site.placePaths).toHaveText(homes.map(computer.real));
}

Given("место по умолчанию {value}", async ({ computer, site }, home: string) => {
  await expectPlaces(site, computer, [home]);
  await site.close();
});

Given("других мест поиска нет", ({ site }) => {
  expect(site.places).toHaveLength(1);
});

Given("среди мест поиска есть {values}", async ({ site }, homes: string[]) => {
  for (const home of homes) if (!site.places.includes(home)) await site.addPlace(home);
});

Given("человек добавил место {value}", async ({ site }, home: string) => {
  await site.addPlace(home);
});

Given("домашняя папка человека {value}", ({ computer }, home: string) => {
  expect(computer.real(home)).toBe(computer.home);
});

Given("в папке {value} есть папка {value}", ({ computer }, parent: string, path: string) => {
  computer.addPath(parent, `${path}/`);
});

Given("в папке {value} есть папки {values}", ({ computer }, parent: string, names: string[]) => {
  for (const name of names) computer.addPath(parent, `${name}/`);
});

Given("папку {value} запрещено читать", ({ computer }, path: string) => {
  computer.forbidReading(path);
});

Given("{value} ссылается на папку {value}", ({ computer }, link: string, target: string) => {
  symlinkSync(computer.real(target), computer.real(link));
});

/** Папка клона: `/Users/anna/code/bakery`. */
const cloneFolder = /^\/Users\/anna\/code\/[^/]+$/;

Given("по пути {value} ничего нет", ({ computer }, path: string) => {
  // Папка клона появляется вместе с проектом, а этот сценарий говорит, что её нет.
  if (cloneFolder.test(path)) rmSync(computer.real(path), { recursive: true });
  expect(existsSync(computer.real(path))).toBe(false);
});

Given("по пути {value} есть файл", ({ computer }, path: string) => {
  writeFileSync(computer.real(path), "");
});

Given("по пути {value} есть папка, которую нельзя читать", ({ computer }, path: string) => {
  computer.forbidReading(path);
});

Given("по пути {value} есть папка без {value}", ({ computer }, path: string, inner: string) => {
  mkdirSync(computer.real(path), { recursive: true });
  expect(existsSync(computer.real(`${path}/${inner}`))).toBe(false);
});

Given("приложение не может записать файл с местами поиска", ({ computer }) => {
  const folder = dirname(computer.real(placesFile));
  mkdirSync(folder);
  chmodSync(folder, 0o500);
});

Given("файл с местами поиска содержит неверные данные", ({ computer }) => {
  mkdirSync(dirname(computer.real(placesFile)));
  writeFileSync(computer.real(placesFile), brokenContent);
});

Given(
  "приложение долго не отвечает про папку {value}",
  async ({ computer, site }, path: string) => {
    await site.holdAnswer(computer.real(path));
  },
);

When("приложение отвечает про папку {value}", async ({ computer, site }, path: string) => {
  await site.releaseAnswer(computer.real(path));
});

When("человек набирает в поле для пути {value}", async ({ computer, site }, path: string) => {
  await site.pathField.fill(computer.real(path));
});

When("человек вводит путь {value}", async ({ computer, site }, path: string) => {
  await site.openMainPage();
  await site.pathField.fill(computer.real(path));
  await site.pathField.press("Enter");
});

When("человек убирает место {value}", async ({ computer, page, site }, home: string) => {
  await site.openMainPage();
  await page.getByRole("button", { name: `Убрать ${computer.real(home)}`, exact: true }).click();
  await expect(site.placeRow(home)).toHaveCount(0);
});

When(
  "приложение получает просьбу убрать место {value}",
  async ({ application, computer }, home: string) => {
    await application.start();
    await application.ask("DELETE", "/api/search-places", { path: computer.real(home) });
  },
);

When("диск {value} отключают", ({ computer }, disk: string) => {
  rmSync(computer.real(disk), { recursive: true });
});

Then("место по умолчанию {value}", async ({ computer, page, site }, home: string) => {
  await expectPlaces(site, computer, [home]);
  // Место по умолчанию отличается тем, что убрать его нельзя.
  await expect(page.getByRole("button", { name: /^Убрать / })).toHaveCount(0);
});

Then("приложение ищет фабрики в месте по умолчанию", async ({ computer, site }) => {
  await expectPlaces(site, computer, [annaHome]);
});

Then("места поиска прежние", async ({ computer, site }) => {
  await expectPlaces(site, computer, site.places);
});

Then("среди мест поиска есть {value}", async ({ site }, home: string) => {
  await site.openMainPage();
  await expect(site.placeRow(home)).toBeVisible();
});

Then("место {value} в списке одно", async ({ site }, home: string) => {
  await expect(site.placeRow(home)).toHaveCount(1);
});

Then(
  /^рядом с местом `(.+)` написано, что (.+)$/,
  async ({ site }, home: string, trouble: string) => {
    await expect(site.placeRow(home)).toContainText(trouble);
  },
);

Then(
  "страница говорит, что папку {value} не удалось прочитать",
  async ({ computer, page }, path: string) => {
    await expect(page.getByText(`Не удалось прочитать ${computer.real(path)}`)).toBeVisible();
  },
);

Then("страница говорит {text}", async ({ page }, text: string) => {
  await expect(page.getByRole("alert")).toHaveText(text);
});

Then("страница говорит, что это место уже есть в списке", async ({ page }) => {
  await expect(page.getByRole("alert")).toHaveText("Это место уже есть в списке");
});

Then("страница говорит, что сохранить место не удалось", async ({ page }) => {
  await expect(page.getByRole("alert")).toContainText("Не удалось сохранить место");
});

Then("страница называет файл с местами поиска", async ({ computer, page, site }) => {
  await site.openMainPage();
  await expect(page.getByText(computer.real(placesFile))).toBeVisible();
});

Then("страница говорит, что до исправления файла менять места нельзя", async ({ page, site }) => {
  const reason = "Пока его не исправят, менять места поиска нельзя.";
  await expect(page.getByText(reason)).toBeVisible();
  await expect(site.addButton).toBeDisabled();
  await expect(site.pickButton).toBeDisabled();
});

Then("содержимое файла с местами поиска прежнее", ({ computer }) => {
  expect(readFileSync(computer.real(placesFile), "utf8")).toBe(brokenContent);
});

Then("в поле для пути остаётся {value}", async ({ computer, site }, path: string) => {
  await expect(site.pathField).toHaveValue(computer.real(path));
});

Then("папка {value} не изменилась", ({ computer }, home: string) => {
  expect(computer.isUntouched(home)).toBe(true);
});

Then("на странице есть поле для пути", async ({ site }) => {
  await expect(site.pathField).toBeEditable();
  await expect(site.addButton).toBeEnabled();
});

Then("на странице есть кнопка выбора папки", async ({ site }) => {
  await expect(site.pickButton).toBeEnabled();
});
