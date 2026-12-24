import { expect, type Page } from "@playwright/test";
import type { Application } from "./application.ts";
import { annaHome } from "./human-computer.ts";

const nothingOpened = "about:blank";

/** Считает, сколько раз страница обновилась сама после того, как её открыл человек. */
function createRefreshCounter(page: Page) {
  let loads = 0;
  return {
    /** Начинает считать. `already` говорит, сколько раз страницу уже открыли. */
    countRefreshes(already = 0) {
      loads = already;
      page.on("load", () => {
        loads += 1;
      });
    },
    refreshes: () => Math.max(loads - 1, 0),
  };
}

/** Страницы приложения глазами человека. */
export function createSite(page: Page, application: Application) {
  const { real } = application;
  /** Места поиска, которые человек задал до проверяемого действия. */
  const places = [annaHome];
  /** Сколько человек готов ждать, пока страница покажет нужное. */
  const patience = { ms: 5000 };

  async function visit(path = "/") {
    await application.start();
    await page.goto(`${application.address()}${path}`);
  }

  /** Открыта ли сейчас страница приложения, а не пустая или чужая. */
  const isOpen = () => page.url().startsWith(application.address());
  const row = (caption: RegExp) => page.getByRole("button", { name: caption });
  const list = page.getByRole("listbox");
  const factoryRow = row(/^(Фабрика|Factory): /);
  // У выбранного варианта стиль добавляет к имени галочку, поэтому ищем по тексту.
  const option = (name: string) =>
    page.getByRole("option").and(page.getByText(real(name), { exact: true }));
  const openMainPage = async () => {
    if (!isOpen()) await visit();
  };

  return {
    places,
    patience,
    ...createRefreshCounter(page),
    visit,
    isOpen,
    openMainPage,
    /** Человек закрыл страницу. Браузер помнит его выбор. */
    close: () => page.goto(nothingOpened),
    openSettings: () => page.getByRole("button", { name: /^(Настройки|Settings)$/ }).click(),
    async openFactories() {
      await openMainPage();
      if (await list.isHidden()) await factoryRow.click();
      await expect(list).toBeVisible();
    },
    async chooseFactory(name: string) {
      await openMainPage();
      await factoryRow.click();
      await option(name).click();
    },
    async addPlace(home: string) {
      application.computer.change(home, "projects/");
      await application.start();
      await application.ask("POST", "/api/search-places", { path: real(home) });
      places.push(home);
    },
    heading: page.getByRole("heading", { level: 1 }),
    factoryRow,
    languageRow: row(/^(Язык|Language): /),
    options: page.getByRole("option"),
    option,
    list,
    search: page.getByRole("textbox", { name: "Поиск" }),
    pathField: page.getByLabel("Путь к папке фабрик"),
    addButton: page.getByRole("button", { name: "Добавить" }),
    pickButton: page.getByRole("button", { name: "Выбрать папку" }),
    dialog: page.getByRole("dialog"),
    /** Строки мест поиска. В окне выбора папки есть свой список, он сюда не входит. */
    placeRows: page.locator(".search-places > ul > li"),
  };
}

export type Site = ReturnType<typeof createSite>;
