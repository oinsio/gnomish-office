import { rmSync } from "node:fs";
import { expect } from "@playwright/test";
import { annaHome, type HumanComputer } from "../human-computer.ts";
import { Given, Step, Then, When } from "../scenario-test.ts";

Given("найдены фабрики {values}", ({ computer, factoryFiles }, projects: string[]) => {
  for (const project of projects) {
    computer.addFactory(project);
    factoryFiles.registerUsualClone(project);
  }
});

Given("найдена фабрика {value}", ({ computer, factoryFiles }, project: string) => {
  computer.addFactory(project);
  factoryFiles.registerUsualClone(project);
});

Given(
  "найдена фабрика {value} проекта {value}",
  ({ computer }, instance: string, project: string) => {
    computer.addFactory(project, { instance });
  },
);

Given(
  "найдена фабрика {value} проекта {value} из папки {value}",
  async ({ computer, site }, instance: string, project: string, home: string) => {
    if (!site.places.includes(home)) await site.addPlace(home);
    computer.addFactory(project, { home, instance });
  },
);

Given("сейчас найдена только фабрика {value}", ({ computer }, project: string) => {
  for (const known of computer.projects()) computer.removeFactory(known);
  computer.addFactory(project);
});

Given("найдено {int} фабрик", ({ computer }, count: number) => {
  for (let index = 0; index < count; index++) computer.addFactory(`shop-${100 + index}`);
});

/** Ставит названную фабрику на место одной из безымянных, чтобы число фабрик осталось прежним. */
function replaceNameless(computer: HumanComputer, project: string, instance?: string) {
  const [nameless] = computer.projects();
  if (!nameless) throw new Error("Сценарий ещё не назвал фабрики, одну из которых можно заменить");
  computer.removeFactory(nameless);
  computer.addFactory(project, { instance });
}

Given("только одна из них называется {value}", ({ computer }, instance: string) => {
  replaceNameless(computer, "bakery", instance);
});

Given(
  "буквы {value} есть только в имени {value}",
  ({ computer }, letters: string, name: string) => {
    replaceNameless(computer, name);
    expect(computer.projects().filter((project) => project.includes(letters))).toEqual([name]);
  },
);

Given("букв {value} нет ни в одном имени", ({ computer }, letters: string) => {
  expect(computer.projects().filter((project) => project.includes(letters))).toEqual([]);
});

Given("в списке фабрик есть {values}", async ({ computer, site }, projects: string[]) => {
  for (const project of projects) computer.addFactory(project);
  await site.openFactories();
  await expect(site.optionNames).toHaveText(projects);
});

/** Добавляет фабрику, если сценарий её ещё не назвал. У названной может быть свой снимок. */
function ensureFactory(computer: HumanComputer, project: string) {
  if (!computer.projects().includes(project)) computer.addFactory(project);
}

Given("открыта фабрика {value}", async ({ computer, site }, project: string) => {
  ensureFactory(computer, project);
  await site.chooseFactory(project);
  await expect(site.heading).toHaveText(project);
});

Given("человек раньше выбрал фабрику {value}", async ({ computer, site }, project: string) => {
  ensureFactory(computer, project);
  await site.chooseFactory(project);
  await expect(site.heading).toHaveText(project);
  await site.close();
});

Given("человек ещё не выбирал фабрику", ({ site }) => {
  expect(site.isOpen()).toBe(false);
});

Given(
  "страница говорит, что фабрика {value} не найдена",
  async ({ computer, page, site }, project: string) => {
    computer.addFactory("bakery");
    computer.addFactory(project);
    await site.chooseFactory(project);
    computer.removeFactory(project);
    await expect(page.getByText(`Фабрика ${project} не найдена`)).toBeVisible();
  },
);

Step("появляется фабрика {value}", ({ computer }, project: string) => {
  computer.addFactory(project);
});

When("исчезает фабрика {value}", ({ computer }, project: string) => {
  computer.removeFactory(project);
});

When("человек выбирает фабрику {value}", async ({ site }, project: string) => {
  await site.chooseFactory(project);
});

When("приложение ищет фабрики", async ({ application, site }) => {
  await expect.poll((await application.readFound()).last).toBeDefined();
  await site.openMainPage();
});

Then("открыта фабрика {value}", async ({ site }, project: string) => {
  await expect(site.heading).toHaveText(project);
  await expect(site.factoryRow).toContainText(project);
});

Then("ни одна фабрика не открыта", async ({ site }) => {
  await expect(site.factoryRow).toContainText("Выберите фабрику");
  await expect(site.heading).toHaveCount(0);
});

Then("в списке фабрик есть {values}", async ({ site }, projects: string[]) => {
  await site.openFactories();
  for (const project of projects) await expect(site.option(project)).toBeVisible();
});

Then("в списке фабрик есть только {value}", async ({ site }, project: string) => {
  await site.openFactories();
  await expect(site.optionNames).toHaveText([project]);
});

Then(
  "не позже чем через {seconds} в списке фабрик есть {values}",
  async ({ site }, timeout: number, projects: string[]) => {
    await site.openFactories();
    await expect(site.optionNames).toHaveText(projects, { timeout });
  },
);

Then(
  "не позже чем через {seconds} в списке фабрик есть только {value}",
  async ({ site }, timeout: number, project: string) => {
    await site.openFactories();
    await expect(site.optionNames).toHaveText([project], { timeout });
  },
);

Then(
  "не позже чем через {seconds} в списке фабрик есть все {int}",
  async ({ computer, site }, timeout: number, count: number) => {
    expect(computer.projects()).toHaveLength(count);
    await site.factoryRow.click({ timeout });
    await expect(site.optionNames).toHaveText(computer.projects(), { timeout });
  },
);

Then("страница говорит, что фабрика {value} не найдена", async ({ page }, project: string) => {
  await expect(page.getByText(`Фабрика ${project} не найдена`)).toBeVisible();
});

Then("страница говорит, что фабрик не найдено", async ({ site }) => {
  await expect(site.heading).toHaveText("Фабрик не найдено");
});

Then(
  "страница говорит, что фабрику проекта {value} ещё не запускали",
  async ({ page }, project: string) => {
    await expect(page.getByText(`Фабрику проекта ${project} ещё не запускали.`)).toBeVisible();
  },
);

Given("в папке {value} есть фабрика {value}", ({ computer }, home: string, project: string) => {
  computer.addFactory(project, { home });
});

Given("в папке {value} нет фабрик", ({ computer }, home: string) => {
  rmSync(computer.real(`${home}/projects`), { recursive: true, force: true });
});

Given("фабрик нет", ({ computer }) => {
  expect(computer.projects()).toEqual([]);
});

Given("папки {value} не существует", ({ computer }, home: string) => {
  expect(home).toBe(annaHome);
  rmSync(computer.real(home), { recursive: true });
});
