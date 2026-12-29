import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";
import type { StageWindow } from "../stage-window.ts";
import { usualWaitMs } from "../usual-wait.ts";

const selected = ["aria-selected", "true"] as const;
const unfolded = ["aria-expanded", "true"] as const;

When("человек открывает вкладку {text}", ({ stageWindow }, name: string) =>
  stageWindow.tab(name).click(),
);

Given("открыта вкладка {text}", async ({ stageWindow }, name: string) => {
  await stageWindow.tab(name).click();
  await expect(stageWindow.tab(name)).toHaveAttribute(...selected);
});

Given("выбор с клавиатуры стоит на вкладке {text}", ({ stageWindow }, name: string) =>
  stageWindow.tab(name).focus(),
);

Then("в окне этапа по порядку стоят вкладки {texts}", ({ stageWindow }, names: string[]) =>
  expect(stageWindow.tabs).toHaveText(names),
);

Then("в окне этапа выбрана вкладка {text}", async ({ stageWindow }, name: string) => {
  await expect(stageWindow.tab(name)).toHaveAttribute(...selected);
  await expect(stageWindow.window.getByRole("tab", { selected: true })).toHaveCount(1);
});

Then(
  "программа чтения с экрана находит выбранную вкладку {text}",
  async ({ stageWindow }, name: string) => {
    await expect(stageWindow.window.getByRole("tab", { selected: true })).toHaveText([name]);
    await expect(stageWindow.window.getByRole("tabpanel", { name, exact: true })).toBeVisible();
  },
);

Then(
  "не позже чем через {seconds} на вкладке по порядку стоят группы {texts}",
  ({ stageWindow }, timeout: number, names: string[]) =>
    expect(stageWindow.groups.locator("> h3")).toHaveText(names, { timeout }),
);

Then("на вкладке по порядку стоят группы {texts}", ({ stageWindow }, names: string[]) =>
  expect(stageWindow.groups.locator("> h3")).toHaveText(names),
);

Then(
  "в группе {text} по порядку стоят файлы {texts}",
  async ({ stageWindow }, group: string, paths: string[]) => {
    const names = stageWindow.filesOf(group).locator(".fold-title button");
    await expect(names).toHaveText(paths);
  },
);

Then(
  "не позже чем через {seconds} в группе {text} стоит {value} файлов",
  ({ stageWindow }, timeout: number, group: string, count: string) =>
    expect(stageWindow.filesOf(group)).toHaveCount(Number(count), { timeout }),
);

Then(
  "не позже чем через {seconds} на вкладке есть текст {text}",
  ({ stageWindow }, timeout: number, text: string) =>
    expect(stageWindow.panel).toContainText(text, { timeout }),
);

Then("на вкладке есть текст {text}", ({ stageWindow }, text: string) =>
  expect(stageWindow.panel).toContainText(text, { timeout: usualWaitMs }),
);

Then("на вкладке нет текста {text}", async ({ stageWindow }, text: string) => {
  // Группы уже показаны, значит, вкладка прочитана и текст мог бы на ней стоять.
  await expect(stageWindow.groups.first()).toBeVisible();
  await expect(stageWindow.panel).not.toContainText(text);
});

async function unfoldFile({ stageWindow }: { stageWindow: StageWindow }, path: string) {
  await expect(stageWindow.sharedTitleOf(path)).toHaveAttribute("aria-expanded", "false", {
    timeout: usualWaitMs,
  });
  await stageWindow.sharedTitleOf(path).click();
  await expect(stageWindow.sharedTitleOf(path)).toHaveAttribute(...unfolded);
}

When("человек разворачивает файл {text} на вкладке", unfoldFile);
Given("развёрнут файл {text} на вкладке", unfoldFile);

Then(
  "в блоке файла {text} есть заголовок {text}",
  ({ stageWindow }, path: string, heading: string) =>
    expect(
      stageWindow
        .sharedFile(path)
        .locator(".formatted-text")
        .getByRole("heading", { name: heading }),
    ).toBeVisible({ timeout: usualWaitMs }),
);

Then(
  "в блоке файла {text} нет знаков {value}",
  async ({ stageWindow }, path: string, signs: string) => {
    await expect(stageWindow.sharedFile(path).locator(".formatted-text")).toBeVisible();
    await expect(stageWindow.sharedFile(path)).not.toContainText(signs);
  },
);

Then("в блоке файла {text} есть текст {text}", ({ stageWindow }, path: string, text: string) =>
  expect(stageWindow.sharedFile(path)).toContainText(text, { timeout: usualWaitMs }),
);

Then(
  "в блоке файла {text} нет текста {text}",
  async ({ stageWindow }, path: string, text: string) => {
    await expect(stageWindow.sharedTitleOf(path)).toHaveAttribute(...unfolded);
    await expect(stageWindow.sharedFile(path).locator(".formatted-text")).toBeVisible();
    await expect(stageWindow.sharedFile(path)).not.toContainText(text);
  },
);

When(
  "человек нажимает ссылку {text} в блоке файла {text}",
  ({ stageWindow }, link: string, path: string) =>
    stageWindow.sharedFile(path).getByRole("link", { name: link, exact: true }).click(),
);

Then("файл {text} на вкладке показывает {text}", ({ stageWindow }, path: string, words: string) =>
  expect(stageWindow.sharedFile(path).locator(".fold-line")).toHaveText(words),
);

Then(
  "файл {text} на вкладке не показывает {text}",
  async ({ stageWindow }, path: string, words: string) => {
    await expect(stageWindow.sharedFile(path)).toBeVisible();
    await expect(stageWindow.sharedFile(path)).not.toContainText(words);
  },
);

Then("в окне этапа есть раздел {text}", ({ stageWindow }, name: string) =>
  expect(stageWindow.section(name)).toBeVisible(),
);
