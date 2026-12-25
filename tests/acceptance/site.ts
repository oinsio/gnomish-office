import { expect, type Locator, type Page, type Request } from "@playwright/test";
import type { Application } from "./application.ts";
import { findInFactoriesSection } from "./factories-section.ts";
import { annaHome } from "./human-computer.ts";

/** На странице столько остановок не бывает. */
const longestTabPath = 40;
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
  const settingsOf = (name: string) => page.getByRole("group", { name, exact: true });
  // В окне выбора папки есть свой список, он сюда не входит.
  const places = page.locator(".search-places > ul");
  return {
    heading: page.getByRole("heading", { level: 1 }),
    factoryRow: row(/^(Фабрика|Factory): /),
    languageRow: row(/^(Язык|Language): /),
    list: page.getByRole("listbox"),
    options,
    /** Названия вариантов без сведений, которые стоят рядом с ними. */
    optionNames: options.locator(".choice-name"),
    // У выбранного варианта стиль добавляет к имени галочку, поэтому ищем по тексту.
    option: (name: string) => options.filter({ has: page.getByText(real(name), { exact: true }) }),
    /** Сведения рядом с названием варианта: состояние и число задач. */
    optionDetails: (name: string) =>
      options
        .filter({ has: page.getByText(real(name), { exact: true }) })
        .locator(".choice-details > span"),
    refreshButton: page.getByRole("button", { name: /^(Обновить|Узнаём задачи)$/ }),
    tasks: page.locator(".awaiting-tasks > li"),
    overview: page.locator(".factory-overview"),
    settingsHint: page.getByRole("button", { name: "Открыть настройки" }),
    factoryGroups: page.locator(".factories-section").getByRole("group"),
    /** Выбор клона и сохранение пути к исполняемому файлу. */
    executableButtons: page
      .locator(".factories-section")
      .getByRole("group")
      .locator(".choice-list-row, form button"),
    ...findInFactoriesSection(page),
    hiddenHint: page.locator(".hidden-hint"),
    settingsOf,
    cloneRow: (name: string) => settingsOf(name).getByRole("button", { name: /^Клон: / }),
    executableField: (name: string) => settingsOf(name).getByLabel("Путь к исполняемому файлу"),
    announcement: page.locator(".factories-section .announcement"),
    saveButton: (name: string) => settingsOf(name).getByRole("button", { name: "Сохранить" }),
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

type Visible = ReturnType<typeof findOnPage>;

/** Переходы между страницами приложения. */
function createNavigation(page: Page, application: Application, { list }: Visible) {
  const openSettings = () => page.getByRole("button", { name: /^(Настройки|Settings)$/ }).click();
  const isInSettings = () => page.url().endsWith("/settings");
  /** Открыта ли сейчас страница приложения, а не пустая или чужая. */
  const isOpen = () => page.url().startsWith(application.address());

  async function visit(path = "/") {
    await application.start();
    await page.goto(`${application.address()}${path}`);
  }

  async function closeList() {
    if (await list.isVisible()) await page.keyboard.press("Escape");
  }

  return {
    visit,
    isOpen,
    /** Путь открытой страницы, например `/settings`. */
    address: () => new URL(page.url()).pathname,
    openSettings,
    closeList,
    async openMainPage() {
      if (!isOpen()) await visit();
    },
    async leaveSettings() {
      if (isInSettings()) await page.getByRole("button", { name: "Назад" }).click();
    },
    /** Страница настроек, откуда бы человек на неё ни шёл. */
    async enterSettings() {
      if (isInSettings()) return;
      if (!isOpen()) return visit("/settings");
      await closeList();
      await openSettings();
    },
    /** Человек закрыл страницу. Браузер помнит его выбор. */
    close: () => page.goto(nothingOpened),
    /** Человек идёт по странице клавишей Tab, пока фокус не встанет куда нужно. */
    async tabTo(target: Locator) {
      await expect(target).toBeVisible();
      for (let count = 0; count < longestTabPath; count++) {
        await page.keyboard.press("Tab");
        if (await target.evaluate((element) => element === document.activeElement)) return;
      }
      throw new Error("Клавишей Tab до этого места не дойти");
    },
  };
}

/** Просьба от чужого сайта, который открыт в том же браузере. */
async function askFromForeignPage(
  page: Page,
  application: Application,
  address: string,
  wish: object,
) {
  await application.start();
  const url = application.address() + address;
  const answered = page.waitForResponse(url);
  // Обычная форма чужого сайта может отправить запрос без разрешения, но ответа не прочитает.
  await page.evaluate(
    ([to = "", body = ""]) => fetch(to, { method: "POST", mode: "no-cors", body }),
    [url, JSON.stringify(wish)],
  );
  application.remember({ status: (await answered).status(), body: "" });
}

/** Страницы приложения глазами человека. */
export function createSite(page: Page, application: Application) {
  const { real } = application;
  const visible = findOnPage(page, real);
  const navigation = createNavigation(page, application, visible);
  const { factoryRow, languageRow, list, option, options } = visible;
  const { isOpen, visit, openMainPage, leaveSettings } = navigation;
  /** Места поиска, которые человек задал до проверяемого действия. */
  const places = [annaHome];
  /** Сколько человек готов ждать, пока страница покажет нужное. */
  const patience = { ms: 5000 };
  /** Что человек хотел сделать последним. Без связи это недоступно, и страница объясняет почему. */
  const attempt: { buttons: Locator[]; reason: string } = {
    buttons: [visible.addButton, visible.pickButton],
    reason: "Менять места поиска можно, только когда есть связь с приложением.",
  };

  const openLanguages = async () => {
    if (!isOpen()) await visit("/settings");
    await languageRow.click();
    await expect(list).toBeVisible();
  };

  return {
    ...visible,
    ...navigation,
    places,
    patience,
    attempt,
    ...createRefreshCounter(page),
    ...createFolderAnswers(page),
    askFromForeignPage: (address: string, wish: object) =>
      askFromForeignPage(page, application, address, wish),
    async openFactories() {
      await openMainPage();
      await leaveSettings();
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
