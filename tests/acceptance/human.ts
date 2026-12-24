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

/** Человек за временным компьютером. Приложение запускается, когда он впервые открывает страницу. */
function createHuman(page: Page) {
  const computer = createComputer([".gnomish/"]);
  let office: Office | undefined;

  async function visit(path = "/") {
    office ??= await startOffice(computer, await findFreePort());
    await page.goto(`${office.address}${path}`);
  }

  const row = (caption: string) => page.getByRole("button", { name: new RegExp(`^${caption}: `) });
  const options = page.getByRole("option");
  const option = (name: string) => page.getByRole("option", { name, exact: true });
  const factoryRow = row("Фабрика");

  return {
    visit,
    addFactories: (names: string[]) =>
      computer.create(names.map((name) => `${projects}/${name}/serve/default/`)),
    removeFactory: (name: string) =>
      rmSync(computer.at(`${projects}/${name}`), { recursive: true }),
    async chooseFactory(name: string) {
      await factoryRow.click();
      await option(name).click();
    },
    openSettings: () => page.getByRole("button", { name: "Настройки" }).click(),
    heading: page.getByRole("heading", { level: 1 }),
    factoryRow,
    languageRow: row("Язык"),
    options,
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

/** Значение в обратных кавычках: имя фабрики, введённый текст, адрес. */
defineParameterType({ name: "value", regexp: /`([^`]*)`/, transformer: (text: string) => text });

export const { Given, When, Then } = createBdd(test);
