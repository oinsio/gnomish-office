import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { expect } from "@playwright/test";
import type { HiddenRecord } from "../../../src/observation/contract.ts";
import type { Application } from "../application.ts";
import { annaHome, type HumanComputer } from "../human-computer.ts";
import { Given, Then, valuesIn, When } from "../scenario-test.ts";
import type { Site } from "../site.ts";
import { factoryName } from "../texts.ts";

const hiddenFile = "/Users/anna/.gnomish-office/hidden.json";
const brokenContent = '{"version":1,"factories":[{';
const hiddenAddress = "/api/hidden";
const reason = "Скрывать и возвращать можно, только когда есть связь с приложением.";

type Saved = {
  factories: { home: string; project: string; instanceName: string }[];
  projects: { home: string; project: string }[];
};

/** Человек скрыл это раньше, поэтому запись уже лежит в файле приложения. */
function rememberHidden(computer: HumanComputer, add: (saved: Saved) => void) {
  const file = computer.real(hiddenFile);
  const saved: Saved = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : { factories: [], projects: [] };
  add(saved);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ version: 1, ...saved }));
}

const rememberFactory = (
  computer: HumanComputer,
  { project, instanceName = "default", home = annaHome }: Partial<Saved["factories"][number]>,
) =>
  rememberHidden(computer, ({ factories }) => {
    factories.push({ home: computer.real(home), project: String(project), instanceName });
  });

Given("человек раньше скрыл фабрику {value}", ({ computer }, project: string) =>
  rememberFactory(computer, { project }),
);

Given(
  "человек раньше скрыл фабрику {value} проекта {value}",
  ({ computer }, instanceName: string, project: string) =>
    rememberFactory(computer, { project, instanceName }),
);

Given(
  "человек раньше скрыл фабрику {value} проекта {value} из папки {value}",
  ({ computer }, instanceName: string, project: string, home: string) =>
    rememberFactory(computer, { project, instanceName, home }),
);

Given("человек раньше скрыл проект {value}", ({ computer }, project: string) =>
  rememberHidden(computer, ({ projects }) => {
    projects.push({ home: computer.real(annaHome), project });
  }),
);

Given("приложение не может записать файл со скрытым", ({ computer }) => {
  const folder = dirname(computer.real(hiddenFile));
  mkdirSync(folder);
  chmodSync(folder, 0o500);
});

Given("файл со скрытым содержит неверные данные", ({ computer }) => {
  mkdirSync(dirname(computer.real(hiddenFile)));
  writeFileSync(computer.real(hiddenFile), brokenContent);
});

async function hideFactory(site: Site, name: string) {
  await site.enterSettings();
  site.attempt.buttons = [site.hideFactoryButton(name)];
  site.attempt.reason = reason;
  if (await site.hideFactoryButton(name).isEnabled()) await site.hideFactoryButton(name).click();
}

When("человек скрывает фабрику {value}", ({ site }, name: string) => hideFactory(site, name));

When(
  "человек скрывает фабрику {value} проекта {value}",
  ({ site }, instance: string, project: string) =>
    hideFactory(site, factoryName(project, instance)),
);

When("человек нажимает «Скрыть» у фабрики {value}", ({ site }, name: string) =>
  hideFactory(site, name),
);

When(
  "на странице {value} человек скрывает фабрику {value}",
  async ({ secondSite }, address: string, name: string) => {
    await expect(secondSite.sectionHeading).toBeVisible();
    expect(secondSite.address()).toBe(address);
    await hideFactory(secondSite, name);
  },
);

async function hideProject(site: Site, project: string) {
  await site.enterSettings();
  await site.hideProjectButton(project).click();
}

When("человек скрывает проект {value}", ({ site }, project: string) => hideProject(site, project));

When("человек нажимает «Скрыть» у проекта {value}", ({ site }, project: string) =>
  hideProject(site, project),
);

async function returnHidden(site: Site, name: string) {
  await site.enterSettings();
  await site.returnButton(name).click();
}

When("человек возвращает фабрику {value}", ({ site }, name: string) => returnHidden(site, name));

When("человек возвращает проект {value}", ({ site }, name: string) => returnHidden(site, name));

When("человек нажимает «Вернуть» у записи {value}", ({ site }, name: string) =>
  returnHidden(site, name),
);

When(
  "на странице {value} человек возвращает фабрику {value}",
  async ({ secondSite }, address: string, name: string) => {
    await expect(secondSite.sectionHeading).toBeVisible();
    expect(secondSite.address()).toBe(address);
    await returnHidden(secondSite, name);
  },
);

const factoryRecord = (application: Application, project: string) => ({
  kind: "factory",
  home: application.real(annaHome),
  project,
  instanceName: "default",
});

const askAbout = async (application: Application, method: string, record: object) => {
  await application.start();
  await application.ask(method, hiddenAddress, record);
};

When("приложение просят скрыть фабрику {value}", ({ application }, project: string) =>
  askAbout(application, "POST", factoryRecord(application, project)),
);

When("приложение просят вернуть фабрику {value}", ({ application }, project: string) =>
  askAbout(application, "DELETE", factoryRecord(application, project)),
);

When("приложение просят скрыть проект {value}", ({ application }, project: string) =>
  askAbout(application, "POST", {
    kind: "project",
    home: application.real(annaHome),
    project,
  }),
);

When("человек клавишей Tab доходит до кнопки «Скрыть» фабрики {value}", ({ site }, name: string) =>
  site.tabTo(site.hideFactoryButton(name)),
);

When("человек клавишей Tab доходит до кнопки «Вернуть» записи {value}", ({ site }, name: string) =>
  site.tabTo(site.returnButton(name)),
);

/** Сколько таких записей среди скрытого. Пока приложение не прислало список, это неизвестно. */
async function expectRecords(
  application: Application,
  { kind, project }: Pick<HiddenRecord, "kind" | "project">,
  count: number,
) {
  const found = await application.readFound();
  const isSame = (record: HiddenRecord) => record.kind === kind && record.project === project;
  await expect.poll(() => found.last()?.hidden.filter(isSame).length).toBe(count);
}

Then("среди скрытого есть фабрика {value}", ({ application }, project: string) =>
  expectRecords(application, { kind: "factory", project }, 1),
);

Then("запись о фабрике {value} среди скрытого одна", ({ application }, project: string) =>
  expectRecords(application, { kind: "factory", project }, 1),
);

Then("среди скрытого нет фабрики {value}", ({ application }, project: string) =>
  expectRecords(application, { kind: "factory", project }, 0),
);

Then("среди скрытого есть проект {value}", ({ application }, project: string) =>
  expectRecords(application, { kind: "project", project }, 1),
);

Then("исполняемый файл фабрики {value} не запускался", ({ factoryFiles }, name: string) => {
  expect(factoryFiles.usual(name).runs()).toEqual([]);
});

Then("страница говорит, что запомнить скрытое не удалось", async ({ page }) => {
  await expect(page.getByRole("alert")).toContainText("Не удалось запомнить скрытое");
});

Then("страница называет файл со скрытым", async ({ computer, page, site }) => {
  await site.enterSettings();
  await expect(page.getByText(computer.real(hiddenFile))).toBeVisible();
});

Then("содержимое файла со скрытым прежнее", ({ computer }) => {
  expect(readFileSync(computer.real(hiddenFile), "utf8")).toBe(brokenContent);
});

Then("страница не спрашивает подтверждения", async ({ site }) => {
  await expect(site.sectionHeading).toBeVisible();
  await expect(site.dialog).toHaveCount(0);
});

Then("в списке скрытого по порядку стоят {values}", async ({ site }, names: string[]) => {
  await expect(site.hiddenNames).toHaveText(names);
});

const kindOf = (site: Site, name: string) => site.hiddenRecord(name).locator(".record-kind");

Then("запись {value} в списке скрытого названа фабрикой", async ({ site }, name: string) => {
  await expect(kindOf(site, name)).toHaveText("фабрика");
});

const placeOf = { первая: 0, вторая: 1, третья: 2 };
type Place = keyof typeof placeOf;

Then(
  /^(первая|вторая|третья) запись списка скрытого называет (.+)$/,
  async ({ computer, site }, place: Place, values: string) => {
    const record = site.hiddenRecords.nth(placeOf[place]);
    for (const part of valuesIn(values)) await expect(record).toContainText(computer.real(part));
  },
);

Then(
  /^(первая|вторая|третья) запись списка скрытого названа проектом$/,
  async ({ site }, place: Place) => {
    const record = site.hiddenRecords.nth(placeOf[place]);
    await expect(record.locator(".record-kind")).toHaveText("проект");
  },
);

const announces = async (site: Site, text: string) => {
  await expect(site.announcement).toHaveText(text);
};

Then("программа чтения с экрана сообщает, что фабрика {value} скрыта", ({ site }, name: string) =>
  announces(site, `Фабрика ${name} скрыта.`),
);

Then(
  "программа чтения с экрана сообщает, что фабрика {value} возвращена",
  ({ site }, name: string) => announces(site, `Фабрика ${name} возвращена.`),
);

Then("фокус стоит на заголовке раздела «Фабрики»", async ({ site }) => {
  await expect(site.sectionHeading).toHaveText("Фабрики");
  await expect(site.sectionHeading).toBeFocused();
});
