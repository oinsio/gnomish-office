import { expect, type Page, type Request } from "@playwright/test";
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

const requestsAboutFolders = /\/api\/(folders|search-places)/;

/** Про какую папку страница спрашивает приложение. */
const askedFolder = (request: Request) =>
  request.postDataJSON()?.path ?? new URL(request.url()).searchParams.get("path");

/** Ответы приложения про папки. Сценарий может их дождаться, задержать и отпустить. */
function createFolderAnswers(page: Page) {
  const held = new Map<string, () => void>();

  /** Второй кадр начинается, когда страница уже показала ответ. Иначе следующий шаг опередил бы её. */
  const waitUntilShown = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );

  return {
    async holdAnswer(folder: string) {
      const { promise, resolve } = Promise.withResolvers<void>();
      held.set(folder, resolve);
      await page.route(requestsAboutFolders, async (route) => {
        if (askedFolder(route.request()) === folder) await promise;
        await route.fallback();
      });
    },
    async releaseAnswer(folder: string) {
      const answered = page.waitForResponse(
        (response) => askedFolder(response.request()) === folder,
      );
      held.get(folder)?.();
      await (await answered).finished();
      await waitUntilShown();
    },
    /** Входит в папку и ждёт, пока страница её покажет. Задержанный сценарием ответ не ждёт. */
    async enterFolder(name: string, click: () => Promise<void>) {
      const asked = page.waitForRequest((request) => askedFolder(request)?.endsWith(`/${name}`));
      await click();
      const request = await asked;
      if (held.has(askedFolder(request))) return;
      await (await request.response())?.finished();
      await waitUntilShown();
    },
  };
}

/** То, что человек находит на странице. Имена из сценария `real` превращает в настоящие. */
function findOnPage(page: Page, real: (text: string) => string) {
  const row = (caption: RegExp) => page.getByRole("button", { name: caption });
  const options = page.getByRole("option");
  // В окне выбора папки есть свой список, он сюда не входит.
  const places = page.locator(".search-places > ul");
  return {
    heading: page.getByRole("heading", { level: 1 }),
    factoryRow: row(/^(Фабрика|Factory): /),
    languageRow: row(/^(Язык|Language): /),
    list: page.getByRole("listbox"),
    options,
    // У выбранного варианта стиль добавляет к имени галочку, поэтому ищем по тексту.
    option: (name: string) => options.and(page.getByText(real(name), { exact: true })),
    search: page.getByRole("textbox", { name: "Поиск" }),
    pathField: page.getByLabel("Путь к папке фабрик"),
    addButton: page.getByRole("button", { name: "Добавить" }),
    pickButton: page.getByRole("button", { name: "Выбрать папку" }),
    dialog: page.getByRole("dialog"),
    placePaths: places.locator(".path"),
    placeRow: (home: string) =>
      places.getByRole("listitem").filter({ has: page.getByText(real(home), { exact: true }) }),
  };
}

/** Страницы приложения глазами человека. */
export function createSite(page: Page, application: Application) {
  const { real } = application;
  const visible = findOnPage(page, real);
  const { factoryRow, languageRow, list, option, options } = visible;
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
  const openMainPage = async () => {
    if (!isOpen()) await visit();
  };
  const openLanguages = async () => {
    if (!isOpen()) await visit("/settings");
    await languageRow.click();
    await expect(list).toBeVisible();
  };

  return {
    ...visible,
    places,
    patience,
    ...createRefreshCounter(page),
    ...createFolderAnswers(page),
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
    openLanguages,
    async chooseLanguage(name: string) {
      await openLanguages();
      await options.filter({ hasText: name }).click();
    },
    async addPlace(home: string) {
      application.computer.addPath(home, "projects/");
      await application.start();
      await application.ask("POST", "/api/search-places", { path: real(home) });
      places.push(home);
    },
  };
}

export type Site = ReturnType<typeof createSite>;
