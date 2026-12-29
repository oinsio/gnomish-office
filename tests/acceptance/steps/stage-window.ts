import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

When("человек открывает окно этапа {value}", ({ stageWindow }, stage: string) =>
  stageWindow.open(stage),
);

Given("открыто окно этапа {value}", ({ stageWindow }, stage: string) => stageWindow.open(stage));

Given(
  "человек открыл окно этапа {value} с клавиатуры",
  async ({ page, site, stageWindow }, stage: string) => {
    await site.tabTo(stageWindow.stationButton(stage));
    await page.keyboard.press("Enter");
    await stageWindow.expectOpen(stage);
  },
);

Then("открыто окно этапа {value}", ({ stageWindow }, stage: string) =>
  stageWindow.expectOpen(stage),
);

Then("окна этапа нет", ({ stageWindow }) => stageWindow.expectClosed());

When("человек щёлкает мимо окна этапа", ({ taskCard }) => taskCard.clickOutside());

When(
  "человек щёлкает мимо окна этапа по подписи участка {value}",
  async ({ hallPoints, taskCard }, stage: string) =>
    taskCard.clickOutside(await hallPoints.findLabel(stage)),
);

Then("заголовок окна этапа равен {text}", ({ stageWindow }, title: string) =>
  expect(stageWindow.title).toHaveText(title),
);

Then("в окне этапа есть текст {text}", ({ stageWindow }, text: string) =>
  stageWindow.expectText(stageWindow.window, text),
);

Then(
  "окно этапа называет первые 7 знаков коммита конвейера фабрики {value}",
  async ({ pipelineFacts, stageWindow }, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    await expect(stageWindow.window).toContainText(new RegExp(`\\b${commit.slice(0, 7)}\\b`));
  },
);

Then(
  "окно этапа называет дату коммита конвейера фабрики {value}",
  async ({ pipelineFacts, stageWindow }, project: string) => {
    const { committedAt } = await pipelineFacts.known(project);
    const date = new Date(committedAt).toLocaleDateString("ru", { dateStyle: "medium" });
    await expect(stageWindow.window).toContainText(date);
  },
);

Then("выбор с клавиатуры стоит внутри окна этапа", ({ stageWindow }) =>
  expect(stageWindow.window.locator(":focus")).toHaveCount(1),
);

Then("в окне этапа нет переключателя закона", async ({ stageWindow }) => {
  await expect(stageWindow.window).toBeVisible();
  await expect(stageWindow.lawSwitch).toHaveCount(0);
});
