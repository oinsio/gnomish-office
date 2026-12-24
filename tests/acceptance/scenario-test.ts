import { test as base, createBdd, defineParameterType } from "playwright-bdd";
import { type Application, createApplication } from "./application.ts";
import { createFactoryFiles, type FactoryFiles } from "./factory-files.ts";
import { createHumanComputer, type HumanComputer } from "./human-computer.ts";
import { changeFile, createLinkedProject, type LinkedProject } from "./linked-project.ts";
import { createLocaleChecks, type LocaleChecks } from "./locale-checks.ts";
import { createSite, type Site } from "./site.ts";
import { createSnapshots, type Snapshots } from "./snapshots.ts";

type World = {
  computer: HumanComputer;
  snapshots: Snapshots;
  /** Клоны, исполняемые файлы и трекеры проектов. */
  factoryFiles: FactoryFiles;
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
  snapshots: async ({ computer }, use) => {
    const snapshots = createSnapshots(computer);
    await use(snapshots);
    snapshots.stopAll();
  },
  factoryFiles: async ({ computer }, use) => {
    const files = createFactoryFiles(computer);
    await use(files);
    files.stopRuns();
  },
  // Приложение закрывается раньше, чем убирают файлы фабрик, иначе оно запустило бы их снова.
  application: async ({ computer, factoryFiles: _files }, use) => {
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

/** Задача: `github:anna/bakery#155` «Починить нестабильный тест». */
defineParameterType({
  name: "task",
  regexp: /`([^`]*)` «([^»]*)»/,
  transformer: (id: string, title: string) => ({ id, title }),
});

/** Состояние в снимке и промежуток между записями: `running` и промежутком 120 секунд. */
defineParameterType({
  name: "pacedState",
  regexp: /`([^`]*)` и промежутком (\d+) секунда?/,
  transformer: (state: string, seconds: string) => ({ state, intervalSeconds: Number(seconds) }),
});

/** Срок в секундах. */
defineParameterType({
  name: "seconds",
  regexp: /(\d+) секунд[аыу]?/,
  transformer: (count: string) => Number(count) * 1000,
});

export const { Given, When, Then, Step } = createBdd(test);
