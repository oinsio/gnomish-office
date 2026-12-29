import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";
import type { Site } from "../site.ts";

Then("строка об этапах фабрики {value} показывает {text}", async ({ site }, name, text: string) => {
  await expect(site.stagesLine(name).getByText(text, { exact: true })).toBeVisible();
});

Then(
  "строка об этапах фабрики {value} называет первые 7 знаков коммита конвейера",
  async ({ pipelineFacts, site }, name: string) => {
    const { commit } = await pipelineFacts.known(name);
    await expect(site.stagesLine(name)).toContainText(new RegExp(`\\b${commit.slice(0, 7)}\\b`));
  },
);

Then(
  "строка об этапах фабрики {value} называет дату коммита конвейера",
  async ({ pipelineFacts, site }, name: string) => {
    const { committedAt } = await pipelineFacts.known(name);
    const date = new Date(committedAt).toLocaleDateString("ru", { dateStyle: "medium" });
    await expect(site.stagesLine(name)).toContainText(date);
  },
);

Then("у фабрики {value} нет строки об этапах", async ({ site }, name: string) => {
  await expect(site.settingsOf(name).getByText("Этапы неизвестны")).toBeVisible();
  await expect(site.stagesLine(name)).toHaveCount(0);
});

When("человек нажимает на строку об этапах фабрики {value}", async ({ site }, name: string) => {
  await site.stagesLine(name).click();
});

When(
  "человек клавишей Tab доходит до строки об этапах фабрики {value}",
  async ({ site }, name: string) => {
    await site.tabTo(site.stagesLine(name));
  },
);

async function expandStages(site: Site, name: string) {
  await site.stagesLine(name).click();
  await expect(site.stages(name).first()).toBeVisible();
}

Given("список этапов фабрики {value} развёрнут", ({ site }, name: string) =>
  expandStages(site, name),
);

Given("развёрнут список этапов фабрики {value}", ({ site }, name: string) =>
  expandStages(site, name),
);

Then("список этапов фабрики {value} свёрнут", async ({ site }, name: string) => {
  await expect(site.stagesLine(name)).toBeVisible();
  await expect(site.stages(name)).toHaveCount(0);
});

const expanded = { свёрнутой: "false", развёрнутой: "true" };

Then(
  /^программа чтения с экрана называет строку об этапах фабрики `(.+)` (свёрнутой|развёрнутой)$/,
  async ({ site }, name: string, state: keyof typeof expanded) => {
    await expect(site.stagesLine(name)).toHaveAttribute("aria-expanded", expanded[state]);
  },
);

Then(
  "в списке этапов фабрики {value} по порядку стоят {values}",
  async ({ site }, name: string, stages: string[]) => {
    await expect(site.stageNames(name)).toHaveText(stages);
  },
);

/** Этап в списке на странице: `implement` в списке этапов фабрики `bakery`. */
const markOf = "этап {value} в списке этапов фабрики {value}";

/** Этап, на котором стоит выбор: на этапе `implement` в списке этапов фабрики `bakery`. */
const focusOf = "этапе {value} в списке этапов фабрики {value}";

When(`человек нажимает на ${markOf}`, ({ site }, stage: string, name: string) =>
  site.stageButton(name, stage).click(),
);

Given(`человек нажал на ${markOf}`, async ({ site, stageWindow }, stage: string, name: string) => {
  await site.stageButton(name, stage).click();
  await stageWindow.expectOpen(stage);
});

Given(`выбор с клавиатуры стоит на ${focusOf}`, ({ site }, stage, name) =>
  site.tabTo(site.stageButton(name, stage)),
);

Then(`выбор с клавиатуры стоит на ${focusOf}`, ({ site }, stage, name) =>
  expect(site.stageButton(name, stage)).toBeFocused(),
);

Then(
  `${markOf} стоит под номером {int}`,
  async ({ site }, stage: string, name: string, position: number) => {
    const marker = site.stage(name, stage).locator(".stage-number");
    await expect(marker).toHaveText(String(position));
  },
);

Then(`${markOf} показывает {text}`, async ({ site }, stage: string, name: string, text: string) => {
  await expect(site.stage(name, stage).getByText(text, { exact: true })).toBeVisible();
});

Then(
  `${markOf} не показывает {text}`,
  async ({ site }, stage: string, name: string, text: string) => {
    await expect(site.stage(name, stage)).toBeVisible();
    await expect(site.stage(name, stage).getByText(text, { exact: true })).toHaveCount(0);
  },
);

Then(
  "под этапом {value} в списке этапов фабрики {value} по порядку стоят {values}",
  async ({ site }, stage: string, name: string, checks: string[]) => {
    await expect(site.checks(name, stage).locator(".check-name")).toHaveText(checks);
  },
);

Then(
  "проверка {value} в списке этапов фабрики {value} показывает {text}",
  async ({ site }, label: string, name: string, text: string) => {
    await expect(site.checkInList(name, label).getByText(text, { exact: true })).toBeVisible();
  },
);

Then(
  "проверка {value} в списке этапов фабрики {value} не показывает {text}",
  async ({ site }, label: string, name: string, text: string) => {
    await expect(site.checkInList(name, label)).toBeVisible();
    await expect(site.checkInList(name, label).getByText(text, { exact: true })).toHaveCount(0);
  },
);

Then(
  "первая проверка этапа {value} в списке этапов фабрики {value} показывает {text}",
  async ({ site }, stage: string, name: string, text: string) => {
    await expect(site.checks(name, stage).first().getByText(text, { exact: true })).toBeVisible();
  },
);
