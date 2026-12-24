import { test as base, createBdd, defineParameterType } from "playwright-bdd";
import { type Application, createApplication } from "./application.ts";
import { createHumanComputer, type HumanComputer } from "./human-computer.ts";
import { changeFile, createLinkedProject, type LinkedProject } from "./linked-project.ts";
import { createLocaleChecks, type LocaleChecks } from "./locale-checks.ts";
import { createSite, type Site } from "./site.ts";

type World = {
  computer: HumanComputer;
  application: Application;
  site: Site;
  localeChecks: LocaleChecks;
  /** Фабрики, которые сценарий уже назвал найденными. */
  namedFactories: Set<string>;
  /** Проект, в котором агент запускает проверку связей. */
  linkedProject: LinkedProject;
};

export const test = base.extend<World>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  computer: async ({}, use) => {
    const computer = createHumanComputer();
    await use(computer);
    computer.remove();
  },
  application: async ({ computer }, use) => {
    const application = await createApplication(computer);
    await use(application);
    await application.leave();
  },
  site: async ({ page, application }, use) => use(createSite(page, application)),
  localeChecks: async ({ application }, use) => use(createLocaleChecks(application.locales)),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  namedFactories: async ({}, use) => use(new Set()),
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует разобрать первый параметр
  linkedProject: async ({}, use) => {
    const project = createLinkedProject();
    await use(project);
    project.remove();
  },
});

/** Значение в обратных кавычках: имя фабрики, введённый текст, путь, клавиша. */
defineParameterType({
  name: "value",
  regexp: /`[^`]*`/,
  transformer: (text: string) => text.slice(1, -1),
});

const quotedValue = /`([^`]*)`/g;

/** Значения в обратных кавычках по порядку, уже без кавычек. */
export const valuesIn = (text: string) =>
  [...text.matchAll(quotedValue)].map(([, value = ""]) => value);

/** Одно или несколько значений: `bakery`, `gnomish-factory` и `weather`. */
defineParameterType({
  name: "values",
  regexp: /`[^`]*`(?:, `[^`]*`)*(?: и `[^`]*`)?/,
  transformer: valuesIn,
});

/** Текст, который видит человек. */
defineParameterType({ name: "text", regexp: /«([^»]*)»/, transformer: (text: string) => text });

/** Документ изменения: `tasks.md` изменения `add-bell`. Шаг получает путь к нему. */
defineParameterType({
  name: "document",
  regexp: /`([^`]*)` изменения `([^`]*)`/,
  transformer: (file: string, change: string) => changeFile(change, file),
});

/** Срок в секундах. */
defineParameterType({
  name: "seconds",
  regexp: /(\d+) секунд[ыу]?/,
  transformer: (count: string) => Number(count) * 1000,
});

export const { Given, When, Then, Step } = createBdd(test);
