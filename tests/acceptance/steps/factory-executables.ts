import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { expect } from "@playwright/test";
import type { Application } from "../application.ts";
import { usualExecutableIn } from "../factory-files.ts";
import { annaHome } from "../human-computer.ts";
import { Given, Step, Then, When } from "../scenario-test.ts";
import type { Site } from "../site.ts";
import { factoryName, textIn } from "../texts.ts";

const executablesFile = "/Users/anna/.gnomish-office/factory-executables.json";
const brokenContent = '{"version":1,"factories":[{';
const cloneAddress = "/api/factory-clone";
const executableAddress = "/api/factory-executable";

/** Рядом со входом в цех та же причина названа ещё раз, и её проверяют другие шаги. */
const says = textIn("main > section:not(.workshop-entry)");

const wishAbout = (application: Application, project: string) => ({
  factory: { home: application.real(annaHome), project, instanceName: "default" },
});

/** Человек сделал выбор раньше. Если страница ещё не открыта, приложение с тех пор закрыли. */
async function chooseEarlier(application: Application, site: Site, address: string, wish: object) {
  await application.start();
  await application.ask("POST", address, wish);
  expect(JSON.parse(application.lastAnswer().body)).toEqual({ outcome: "changed" });
  if (!site.isOpen()) await application.stop("SIGINT");
}

Given(
  "у проекта {value} зарегистрирован клон {value}",
  ({ factoryFiles }, project: string, clone: string) => {
    factoryFiles.registerClones(project, [...factoryFiles.namedClones(project), clone]);
  },
);

When(
  "у проекта {value} регистрируют клон {value}",
  ({ factoryFiles }, project: string, clone: string) => {
    factoryFiles.registerClones(project, [...factoryFiles.project(project).clones, clone]);
  },
);

When(
  "у проекта {value} убирают клон {value}",
  ({ factoryFiles }, project: string, removed: string) => {
    const { clones } = factoryFiles.project(project);
    expect(clones).toContain(removed);
    factoryFiles.registerClones(
      project,
      clones.filter((clone) => clone !== removed),
    );
  },
);

Given("у проекта {value} нет зарегистрированных клонов", ({ factoryFiles }, project: string) => {
  factoryFiles.registerClones(project, []);
});

/** Проект, в клоне которого лежит этот путь: `/Users/anna/code/bakery/gnomish`. */
const projectIn = (path: string) => path.match(/\/code\/([^/-]+)/)?.[1] ?? "";

Step(
  /^по пути `(.+)` (?:лежит|появляется) исполняемый файл фабрики$/,
  ({ factoryFiles }, path: string) => {
    factoryFiles.putExecutable(projectIn(path), path);
  },
);

function placeWithoutPermission(path: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, "", { mode: 0o644 });
}

Given(/^по пути `(.+)` лежит файл без права на запуск$/, ({ computer }, path: string) =>
  placeWithoutPermission(computer.real(path)),
);

Given(
  /^в клоне `(.+)` исполняемый файл отвечает, что человека ждёт (\d+) задачи$/,
  ({ factoryFiles }, clone: string, count: string) => {
    const project = projectIn(clone);
    factoryFiles.putExecutable(project, usualExecutableIn(clone));
    factoryFiles.updateTracker(project, (known) => {
      known.awaiting = Array.from({ length: Number(count) }, (_, index) => ({
        id: `github:anna/${project}#${300 + index}`,
        title: `Задача ${300 + index}`,
        parkReason: "infra",
      }));
    });
  },
);

Given(
  "исполняемого файла фабрики {value} нет по пути",
  ({ computer, projectPipelines }, project: string) => {
    const path = usualExecutableIn(projectPipelines.cloneOf(project));
    expect(existsSync(computer.real(path))).toBe(false);
  },
);

Given("в клоне {value} исполняемого файла нет", ({ computer }, clone: string) => {
  expect(existsSync(computer.real(usualExecutableIn(clone)))).toBe(false);
});

Given(
  "человек выбрал для фабрики {value} клон {value}",
  async ({ application, site }, project: string, clone: string) => {
    const wish = { ...wishAbout(application, project), clone: application.real(clone) };
    await chooseEarlier(application, site, cloneAddress, wish);
  },
);

Given(
  "человек указал для фабрики {value} путь к исполняемому файлу {value}",
  async ({ application, site }, project: string, path: string) => {
    const wish = { ...wishAbout(application, project), path: application.real(path) };
    await chooseEarlier(application, site, executableAddress, wish);
  },
);

Given(
  "приложение не может записать файл с клонами и исполняемыми файлами фабрик",
  ({ computer }) => {
    const folder = dirname(computer.real(executablesFile));
    mkdirSync(folder);
    chmodSync(folder, 0o500);
  },
);

Given("файл с клонами и исполняемыми файлами фабрик содержит неверные данные", ({ computer }) => {
  mkdirSync(dirname(computer.real(executablesFile)));
  writeFileSync(computer.real(executablesFile), brokenContent);
});

When("человек открывает страницу настроек", async ({ site }) => {
  await site.enterSettings();
});

async function chooseClone(site: Site, name: string, clone: string) {
  await site.enterSettings();
  await site.cloneRow(name).click();
  await site.option(clone).click();
}

When("человек выбирает для фабрики {value} клон {value}", ({ site }, name: string, clone: string) =>
  chooseClone(site, name, clone),
);

When(
  "человек выбирает для фабрики {value} проекта {value} клон {value}",
  ({ site }, instance: string, project: string, clone: string) =>
    chooseClone(site, factoryName(project, instance), clone),
);

When(
  "человек набирает в поле пути к исполняемому файлу фабрики {value} {value}",
  async ({ site }, name: string, path: string) => {
    await site.executableField(name).fill(path);
  },
);

When("человек нажимает «Сохранить» у фабрики {value}", async ({ site }, name: string) => {
  await site.saveButton(name).click();
});

async function savePath(site: Site, name: string, path: string) {
  site.attempt.buttons = [site.saveButton(name), site.cloneRow(name)];
  site.attempt.reason =
    "Менять клон и исполняемый файл можно, только когда есть связь с приложением.";
  await site.executableField(name).fill(path);
  await site.executableField(name).press("Enter");
}

When(
  "человек указывает для фабрики {value} путь к исполняемому файлу {value}",
  ({ site }, name: string, path: string) => savePath(site, name, path),
);

When(
  "человек указывает для фабрики {value} пустой путь к исполняемому файлу",
  ({ site }, name: string) => savePath(site, name, ""),
);

When(
  "человек клавишей Tab доходит до списка клонов фабрики {value}",
  async ({ site }, name: string) => {
    await site.tabTo(site.cloneRow(name));
  },
);

When(
  "приложение получает просьбу выбрать для фабрики {value} клон {value}",
  async ({ application }, project: string, clone: string) => {
    await application.start();
    const wish = { ...wishAbout(application, project), clone: application.real(clone) };
    await application.ask("POST", cloneAddress, wish);
  },
);

When(
  "эта страница просит приложение указать для фабрики {value} путь к исполняемому файлу {value}",
  async ({ application, site }, project: string, path: string) => {
    const wish = { ...wishAbout(application, project), path };
    await site.askFromForeignPage(executableAddress, wish);
  },
);

When(
  "эта страница просит приложение выбрать для фабрики {value} клон {value}",
  async ({ application, site }, project: string, clone: string) => {
    const wish = { ...wishAbout(application, project), clone: application.real(clone) };
    await site.askFromForeignPage(cloneAddress, wish);
  },
);

async function expectClone(site: Site, name: string, clone: string, timeout = site.patience.ms) {
  await site.enterSettings();
  await expect(site.cloneRow(name)).toHaveAccessibleName(`Клон: ${clone}`, { timeout });
}

Then("клон фабрики {value} равен {value}", ({ computer, site }, name: string, clone: string) =>
  expectClone(site, name, computer.real(clone)),
);

Then(
  "клон фабрики {value} проекта {value} равен {value}",
  ({ computer, site }, instance: string, project: string, clone: string) =>
    expectClone(site, factoryName(project, instance), computer.real(clone)),
);

Then(
  "не позже чем через {seconds} клон фабрики {value} равен {value}",
  ({ computer, site }, limitMs: number, name: string, clone: string) =>
    expectClone(site, name, computer.real(clone), limitMs),
);

const noChoice = "Выберите клон";

Then("клон фабрики {value} не выбран", async ({ factoryFiles, site }, name: string) => {
  await site.enterSettings();
  if (factoryFiles.project(name).clones.length > 0) return expectClone(site, name, noChoice);
  await expect(site.settingsOf(name)).toBeVisible();
  await expect(site.cloneRow(name)).toHaveCount(0);
});

Then(
  "клон фабрики {value} проекта {value} не выбран",
  ({ site }, instance: string, project: string) =>
    expectClone(site, factoryName(project, instance), noChoice),
);

Then(
  "не позже чем через {seconds} клон фабрики {value} не выбран",
  ({ site }, limitMs: number, name: string) => expectClone(site, name, noChoice, limitMs),
);

Then(
  "исполняемый файл фабрики {value} ищется по пути {value}",
  async ({ computer, site }, name: string, path: string) => {
    await site.enterSettings();
    await expect(site.settingsOf(name).locator(".path")).toHaveText(computer.real(path));
  },
);

Step(
  "в поле пути к исполняемому файлу фабрики {value} написано {value}",
  async ({ site }, name: string, path: string) => {
    await expect(site.executableField(name)).toHaveValue(path);
  },
);

Step("страница говорит, что для фабрики {value} не выбран клон", ({ page }, name: string) =>
  says(page, `Для фабрики ${name} не выбран клон.`),
);

Then("страница говорит, что у проекта {value} нет клонов", ({ page }, project: string) =>
  says(page, `У проекта ${project} нет клонов.`),
);

Then("страница говорит, что исполняемый файл фабрики {value} найден", ({ page }, name: string) =>
  says(page, `Исполняемый файл фабрики ${name} найден.`),
);

Then(
  "не позже чем через {seconds} страница говорит, что исполняемый файл фабрики {value} найден",
  async ({ page }, timeout: number, name: string) => {
    const text = page.getByText(`Исполняемый файл фабрики ${name} найден.`);
    await expect(text).toBeVisible({ timeout });
  },
);

Then(
  "страница говорит, что исполняемого файла фабрики {value} нет по пути {value}",
  ({ computer, page }, name: string, path: string) =>
    says(page, `Исполняемого файла фабрики ${name} нет по пути ${computer.real(path)}.`),
);

Then("страница говорит, что файл {value} нельзя запускать", ({ computer, page }, path: string) =>
  says(page, `Файл ${computer.real(path)} нельзя запускать.`),
);

Then("страница говорит, что сохранить клон и исполняемый файл не удалось", async ({ page }) => {
  await expect(page.getByRole("alert")).toContainText("Не удалось сохранить клон");
});

Then(
  "страница называет файл с клонами и исполняемыми файлами фабрик",
  async ({ computer, page }) => {
    await expect(page.getByText(computer.real(executablesFile))).toBeVisible();
  },
);

Then(
  "страница говорит, что до исправления файла менять клон и исполняемый файл нельзя",
  async ({ page, site }) => {
    const reason = "Пока его не исправят, менять клон и исполняемый файл нельзя.";
    await expect(page.getByText(reason)).toBeVisible();
    expect(await site.executableButtons.count()).toBeGreaterThan(0);
    for (const row of await site.executableButtons.all()) await expect(row).toBeDisabled();
  },
);

Then("содержимое файла с клонами и исполняемыми файлами фабрик прежнее", ({ computer }) => {
  expect(readFileSync(computer.real(executablesFile), "utf8")).toBe(brokenContent);
});

Then(
  "в строке списка клонов фабрики {value} написано {value}",
  ({ computer, site }, name: string, clone: string) =>
    expectClone(site, name, computer.real(clone)),
);

Then(
  "в строке списка клонов фабрики {value} написано {text}",
  ({ site }, name: string, text: string) => expectClone(site, name, text),
);

Given("клон фабрики {value} не выбран", ({ factoryFiles }, name: string) =>
  // Из двух клонов приложение само не выбирает.
  factoryFiles.registerClones(name, [`/Users/anna/code/${name}`, `/Users/anna/second/${name}`]),
);
