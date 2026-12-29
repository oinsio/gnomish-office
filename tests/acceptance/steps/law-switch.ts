import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";
import type { StageWindow } from "../stage-window.ts";
import { usualWaitMs } from "../usual-wait.ts";

const choose = (stageWindow: StageWindow, row: string) => stageWindow.lawRow(row).check();

When("человек выбирает в переключателе закона строку {text}", ({ stageWindow }, row: string) =>
  choose(stageWindow, row),
);

Given("в переключателе закона выбрана строка {text}", ({ stageWindow }, row: string) =>
  choose(stageWindow, row),
);

Given(
  "выбор с клавиатуры стоит на строке {text} переключателя закона",
  ({ stageWindow }, row: string) => stageWindow.lawRow(row).focus(),
);

Then(
  "не позже чем через {seconds} в переключателе закона по порядку стоят строки {texts}",
  ({ stageWindow }, timeout: number, rows: string[]) =>
    expect(stageWindow.lawRowTexts).toHaveText(rows, { timeout }),
);

Then(
  "не позже чем через {seconds} в переключателе закона стоят {value} строки",
  ({ stageWindow }, timeout: number, count: string) =>
    expect(stageWindow.lawRowTexts).toHaveCount(Number(count), { timeout }),
);

Then("в переключателе закона выбрана строка {text}", async ({ stageWindow }, row: string) => {
  await expect(stageWindow.lawRow(row)).toBeChecked();
  await expect(stageWindow.lawSwitch.getByRole("radio", { checked: true })).toHaveCount(1);
});

Then(
  "не позже чем через {seconds} в окне этапа нет переключателя закона",
  async ({ stageWindow }, timeout: number) => {
    await expect(stageWindow.window).toBeVisible();
    await expect(stageWindow.lawSwitch).toHaveCount(0, { timeout });
  },
);

Then(
  "строка {text} называет первые {int} знаков коммита конвейера фабрики {value}",
  async ({ stageWindow, pipelineFacts }, row: string, length: number, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    await expect(stageWindow.lawRowCommit(row)).toContainText(commit.slice(0, length));
    await expect(stageWindow.lawRowCommit(row)).not.toContainText(commit.slice(0, length + 1));
  },
);

Then(
  "строка {text} называет первые {int} знаков прежнего коммита ветки для новых задач",
  async ({ stageWindow, lawTimeline }, row: string, length: number) => {
    const commit = lawTimeline.commitOf(lawTimeline.onlyProject(), "previous");
    await expect(stageWindow.lawRowCommit(row)).toContainText(commit.slice(0, length));
    await expect(stageWindow.lawRowCommit(row)).not.toContainText(commit.slice(0, length + 1));
  },
);

Then(
  "программа чтения с экрана находит группу {text} с выбранной строкой {text}",
  ({ page }, group: string, row: string) =>
    expect(
      page
        .getByRole("radiogroup", { name: group, exact: true })
        .getByRole("radio", { name: row, exact: true, checked: true }),
    ).toHaveCount(1, { timeout: usualWaitMs }),
);

Then(
  "не позже чем через {seconds} в переключателе закона выбрана строка {text}",
  ({ stageWindow }, timeout: number, row: string) =>
    expect(stageWindow.lawRow(row)).toBeChecked({ timeout }),
);
