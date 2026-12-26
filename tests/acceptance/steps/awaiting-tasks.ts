import { expect, type Page } from "@playwright/test";
import type { Application } from "../application.ts";
import type { FactoryFiles } from "../factory-files.ts";
import { Given, Step, Then, valuesIn, When } from "../scenario-test.ts";
import { createSite, type Site } from "../site.ts";
import { factoryName, textIn } from "../texts.ts";

const says = textIn("main");

const runsOf = (files: FactoryFiles, name: string) => files.usual(name).runs();

Given(
  "приложение спросило исполняемый файл фабрики {value} о задачах в ожидании",
  async ({ factoryFiles, site }, name: string) => {
    await site.openMainPage();
    await expect.poll(() => runsOf(factoryFiles, name).length).toBe(1);
  },
);

Then(
  "приложение спросило исполняемый файл фабрики {value} о задачах в ожидании",
  async ({ factoryFiles }, name: string) => {
    await expect.poll(() => runsOf(factoryFiles, name).length).toBeGreaterThan(0);
  },
);

async function askToRefresh(site: Site) {
  await site.openMainPage();
  await site.closeList();
  site.attempt.buttons = [site.refreshButton];
  site.attempt.reason = "Обновить задачи можно, только когда есть связь с приложением.";
  if (await site.refreshButton.isEnabled()) await site.refreshButton.click();
}

/** Кнопки обновления в цехе нет, поэтому человек нажимает её в соседнем окне, а цех остаётся открытым. */
async function refreshInNextWindow(page: Page, application: Application) {
  const window = await page.context().newPage();
  const { awaiting } = await application.readFound();
  const readKnowledge = () => JSON.stringify(awaiting()?.map(({ knowledge }) => knowledge));
  await expect.poll(readKnowledge).toContain("receivedAt");
  const before = readKnowledge();
  await askToRefresh(createSite(window, application));
  await expect.poll(readKnowledge).not.toBe(before);
  await window.close();
}

When("человек просит обновить задачи в ожидании", async ({ application, page, site }) => {
  if (site.address() === "/workshop") await refreshInNextWindow(page, application);
  else await askToRefresh(site);
});

When(
  "человек {int} раза подряд просит обновить задачи в ожидании",
  async ({ site }, times: number) => {
    for (let count = 0; count < times; count++) await askToRefresh(site);
  },
);

When("человек клавишей Tab доходит до кнопки «Обновить»", async ({ site }) => {
  await site.closeList();
  await site.tabTo(site.refreshButton);
});

const showsCount = (site: Site, name: string, count: number, timeout = site.patience.ms) =>
  expect(site.optionDetails(name).last()).toHaveText(new RegExp(`^ждут: ${count}(,|$)`), {
    timeout,
  });

Step("у фабрики {value} задач в ожидании {int}", async ({ site }, name: string, count: number) => {
  await site.openFactories();
  await showsCount(site, name, count);
});

Then(
  "у фабрики {value} проекта {value} задач в ожидании {int}",
  async ({ site }, instance: string, project: string, count: number) => {
    await site.openFactories();
    await showsCount(site, factoryName(project, instance), count);
  },
);

Then(
  "не позже чем через {seconds} у фабрики {value} задач в ожидании {int}",
  async ({ site }, limitMs: number, name: string, count: number) => {
    await site.openFactories();
    await showsCount(site, name, count, limitMs);
  },
);

Then("число задач в ожидании фабрики {value} неизвестно", async ({ site }, name: string) => {
  await site.openFactories();
  await expect(site.optionDetails(name).last()).toHaveText("ждут: неизвестно");
});

const placeOf = { первая: 0, вторая: 1, третья: 2 };

for (const place of ["первая", "вторая", "третья"] as const) {
  Then(
    `${place} задача в ожидании {task} с причиной {text}`,
    async ({ site }, { id, title }: { id: string; title: string }, reason: string) => {
      const row = site.tasks.nth(placeOf[place]);
      await expect(row.locator("span")).toHaveText([id, title, reason]);
    },
  );
}

Then("на странице нет задачи в ожидании {value}", async ({ page, site }, taskNumber: string) => {
  await expect(site.overview).toBeVisible();
  await expect(page.getByText(taskNumber, { exact: true })).toHaveCount(0);
});

/** Ждёт, пока приложение получит все ответы. Раньше этого число запусков ещё может вырасти. */
async function waitUntilAnswered(files: FactoryFiles, name: string, site: Site) {
  const isEveryRunOver = () => runsOf(files, name).every(({ isAlive }) => !isAlive());
  await expect.poll(isEveryRunOver, { timeout: 10_000 }).toBe(true);
  await site.openFactories();
  await expect(site.optionDetails(name).last()).not.toHaveText("ждут: узнаём");
}

Then(
  /^исполняемый файл фабрики `(.+)` запущен (\d+) раза?$/,
  async ({ factoryFiles, site }, name: string, times: string) => {
    await waitUntilAnswered(factoryFiles, name, site);
    expect(runsOf(factoryFiles, name)).toHaveLength(Number(times));
  },
);

async function firstRun(files: FactoryFiles, name: string) {
  await expect.poll(() => runsOf(files, name)[0]?.words.length).toBeGreaterThan(0);
  const [run] = runsOf(files, name);
  if (!run) throw new Error(`Исполняемый файл фабрики ${name} не запускали`);
  return run;
}

Then(
  /^исполняемый файл фабрики `([^`]+)` запущен со словами (.+)$/,
  async ({ computer, factoryFiles }, name: string, words: string) => {
    const run = await firstRun(factoryFiles, name);
    expect(run.words).toEqual(valuesIn(words).map(computer.real));
  },
);

Then(
  "исполняемый файл фабрики {value} запущен со словом {value}",
  async ({ factoryFiles }, name: string, word: string) => {
    expect((await firstRun(factoryFiles, name)).words).toContain(word);
  },
);

Then(
  "других слов исполняемый файл фабрики {value} не получил",
  async ({ factoryFiles }, name: string) => {
    expect((await firstRun(factoryFiles, name)).words).toHaveLength(4);
  },
);

Then(
  "исполняемый файл фабрики {value} запущен с переменной {value}, равной {value}",
  async ({ factoryFiles }, name: string, variable: string, value: string) => {
    const { environment } = await firstRun(factoryFiles, name);
    expect(environment).toContain(`${variable}=${value}`);
  },
);

const receivedAt = (time: string) => `Сведения о задачах получены в ${time}.`;
const outdatedSince = (time: string) => `Сведения о задачах получены в ${time} и устарели.`;

Step(
  /^страница получила задачи в ожидании фабрики `(.+)` в (\d+:\d+)$/,
  async ({ application, page, site }, name: string, time: string) => {
    application.setTime(time);
    // Уже открытая страница получила задачи раньше, поэтому просим их ещё раз в нужное время.
    if (site.isOpen()) await askToRefresh(site);
    else await site.openMainPage();
    await expect(site.heading).toHaveText(name);
    await says(page, receivedAt(time));
  },
);

Given(
  /^страница говорит, что задачи в ожидании получены в (\d+:\d+) и устарели$/,
  async ({ application, factoryFiles, page, site }, time: string) => {
    const name = String(await site.heading.textContent());
    const executable = factoryFiles.usual(name);
    application.setTime(time);
    // Клон только что появился, и приложение узнаёт о нём само.
    await says(page, receivedAt(time));
    executable.failWith("tracker unreachable");
    await askToRefresh(site);
    await says(page, outdatedSince(time));
  },
);

Then(/^страница говорит, что задачи в ожидании получены в (\d+:\d+)$/, ({ page }, time: string) =>
  says(page, receivedAt(time)),
);

Then(
  /^страница говорит, что задачи в ожидании получены в (\d+:\d+) и устарели$/,
  async ({ page, site }, time: string) => {
    await site.closeList();
    await says(page, outdatedSince(time));
  },
);

Then("страница не говорит, что задачи в ожидании устарели", async ({ page, site }) => {
  await expect(site.overview.getByText("Сведения о задачах получены")).toBeVisible();
  await expect(page.getByText("устарели")).toHaveCount(0);
});
