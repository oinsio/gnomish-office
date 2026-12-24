import { rmSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test as base, createBdd, defineParameterType } from "playwright-bdd";
import {
  createComputer,
  findFreePort,
  type Office,
  startOffice,
} from "../fixtures/office-process.ts";

const projects = ".gnomish/projects";
const nothingOpened = "about:blank";

/** Человек за временным компьютером. Приложение запускается, когда он впервые обращается к нему. */
function createHuman(page: Page) {
  const computer = createComputer([".gnomish/"]);
  const factories = new Set<string>();
  let office: Office | undefined;

  async function startApplication() {
    office ??= await startOffice(computer, await findFreePort());
    return office;
  }

  async function visit(path = "/") {
    const { address } = await startApplication();
    await page.goto(`${address}${path}`);
  }

  const isPageOpen = () => page.url() !== nothingOpened;
  const row = (caption: string) => page.getByRole("button", { name: new RegExp(`^${caption}: `) });
  // У выбранного варианта стиль добавляет к имени галочку, поэтому ищем по тексту.
  const option = (name: string) =>
    page.getByRole("option").and(page.getByText(name, { exact: true }));

  return {
    startApplication,
    visit,
    isPageOpen,
    openMainPage: async () => {
      if (!isPageOpen()) await visit();
    },
    factoryNames: () => [...factories],
    addFactory(name: string) {
      factories.add(name);
      computer.create([`${projects}/${name}/serve/default/`]);
    },
    removeFactory(name: string) {
      factories.delete(name);
      rmSync(computer.at(`${projects}/${name}`), { recursive: true });
    },
    chooseInList: (name: string) => option(name).click(),
    openSettings: () => page.getByRole("button", { name: "Настройки" }).click(),
    heading: page.getByRole("heading", { level: 1 }),
    factoryRow: row("Фабрика"),
    languageRow: row("Язык"),
    options: page.getByRole("option"),
    option,
    list: page.getByRole("listbox"),
    search: page.getByRole("textbox", { name: "Поиск" }),
    async leave() {
      await office?.close();
      computer.remove();
    },
  };
}

export const test = base.extend<{ human: ReturnType<typeof createHuman> }>({
  human: async ({ page }, use) => {
    const human = createHuman(page);
    await use(human);
    await human.leave();
  },
});

/** Значение в обратных кавычках: имя фабрики, введённый текст, адрес, клавиша. */
defineParameterType({ name: "value", regexp: /`([^`]*)`/, transformer: (text: string) => text });

/** Текст, который видит человек. */
defineParameterType({ name: "text", regexp: /«([^»]*)»/, transformer: (text: string) => text });

export const { Given, When, Then } = createBdd(test);
