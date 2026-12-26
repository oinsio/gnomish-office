import { expect } from "@playwright/test";
import { Given, Step, Then, When } from "../scenario-test.ts";
import { textIn } from "../texts.ts";

type PacedState = { state: string; intervalSeconds: number };

const inSeconds = (ms: number) => ms / 1000;

Given(
  "снимок фабрики {value} записан {seconds} назад с состоянием {value}",
  ({ snapshots }, name: string, ageMs: number, state: string) => {
    snapshots.write(name, { state, ageSeconds: inSeconds(ageMs) });
  },
);

Given(
  "снимок фабрики {value} записан {seconds} назад с состоянием {pacedState}",
  ({ snapshots }, name: string, ageMs: number, recorded: PacedState) => {
    snapshots.write(name, { ...recorded, ageSeconds: inSeconds(ageMs) });
  },
);

Given(
  "снимки всех фабрик записаны {seconds} назад с состоянием {value}",
  ({ computer, snapshots }, ageMs: number, state: string) => {
    for (const name of computer.projects()) {
      snapshots.write(name, { state, ageSeconds: inSeconds(ageMs) });
    }
  },
);

Given(
  "время записи снимка фабрики {value} на {seconds} позже текущего, а состояние в нём {value}",
  ({ snapshots }, name: string, aheadMs: number, state: string) => {
    snapshots.write(name, { state, ageSeconds: -inSeconds(aheadMs) });
  },
);

Given("у фабрики {value} нет снимка", ({ snapshots }, name: string) => {
  snapshots.remove(name);
});

Given("у фабрики {value} нет снимка состояния", ({ snapshots }, name: string) => {
  snapshots.remove(name);
});

Given("снимок фабрики {value} содержит неверные данные", ({ snapshots }, name: string) => {
  snapshots.writeDamaged(name);
});

Given(
  "снимок фабрики {value} записан в формате {value}",
  ({ snapshots }, name: string, version: string) => {
    snapshots.write(name, { state: "running", version: Number(version) });
  },
);

Given("фабрика {value} ведёт задачу {value}", ({ snapshots }, name: string, taskId: string) => {
  snapshots.changeTasks(name, [taskId]);
});

When("фабрика {value} больше не записывает снимок", ({ snapshots }, name: string) => {
  snapshots.stopWriting(name);
});

When(
  "фабрика {value} записывает снимок с состоянием {value}",
  ({ snapshots }, name: string, state: string) => {
    snapshots.write(name, { state });
  },
);

When("фабрика {value} берёт задачу {value}", ({ snapshots }, name: string, taskId: string) => {
  snapshots.changeTasks(name, [taskId]);
});

When("фабрика {value} отпускает задачу {value}", ({ snapshots }, name: string, taskId: string) => {
  expect(snapshots.tasksOf(name)).toContain(taskId);
  snapshots.changeTasks(name, []);
});

Step("фабрика {value} показана как {text}", async ({ site }, name: string, status: string) => {
  await site.openFactories();
  await expect(site.optionDetails(name).first()).toHaveText(status);
});

Then(
  "не позже чем через {seconds} фабрика {value} показана как {text}",
  async ({ site }, timeout: number, name: string, status: string) => {
    await site.openFactories();
    await expect(site.optionDetails(name).first()).toHaveText(status, { timeout });
  },
);

Then("вариант {value} показывает {text}", async ({ site }, name: string, text: string) => {
  await expect(site.optionDetails(name).getByText(text, { exact: true })).toBeVisible();
});

Then(
  "рядом с состоянием фабрики {value} стоят дата и время её последнего снимка",
  async ({ snapshots, site }, name: string) => {
    const time = new Intl.DateTimeFormat("ru", { dateStyle: "medium", timeStyle: "short" });
    const text = `Последний снимок состояния записан ${time.format(snapshots.writtenAt(name))}.`;
    await expect(site.heading).toHaveText(name);
    await expect(site.overview.getByText(text)).toBeVisible();
  },
);

Then("рядом с состоянием фабрики {value} нет даты и времени", async ({ site }, name: string) => {
  await expect(site.heading).toHaveText(name);
  await expect(site.overview.getByText("работает", { exact: true })).toBeVisible();
  await expect(site.overview.getByText("Последний снимок")).toHaveCount(0);
});

const says = textIn(".factory-overview");

Then("страница говорит, что у фабрики {value} нет снимка состояния", ({ page }, name: string) =>
  says(page, `У фабрики ${name} нет снимка состояния.`),
);

Then(
  "страница говорит, что снимок состояния фабрики {value} не удалось прочитать",
  ({ page }, name: string) => says(page, `Снимок состояния фабрики ${name} не удалось прочитать.`),
);

Then(
  "страница говорит, что снимок состояния фабрики {value} записан в незнакомом формате {value}",
  ({ page }, name: string, version: string) =>
    says(page, `Снимок состояния фабрики ${name} записан в незнакомом формате ${version}.`),
);

Then(
  "страница говорит, что фабрика {value} назвала незнакомое состояние {value}",
  ({ page }, name: string, word: string) =>
    says(page, `Фабрика ${name} назвала незнакомое состояние ${word}.`),
);
