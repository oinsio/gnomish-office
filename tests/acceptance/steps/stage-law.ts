import { expect } from "@playwright/test";
import { isLastLetterShown } from "../last-letter.ts";
import { Given, Then, When } from "../scenario-test.ts";
import type { StageWindow } from "../stage-window.ts";

const instructions = "Инструкция";

When("человек открывает файл {value} из инструкции работника", async ({ stageWindow }, path) => {
  await stageWindow.unfoldBlock("Гном-работник", instructions);
  await stageWindow.openLink(stageWindow.block(instructions), path);
});

When("человек нажимает ссылку {text} в блоке {text}", ({ stageWindow }, link: string, block) =>
  stageWindow.openLink(stageWindow.block(block), link),
);

Given("в окне этапа открыт файл {text}", async ({ stageWindow }, path: string) => {
  await stageWindow.openLink(stageWindow.window, path);
  await expect(stageWindow.file(path)).toBeVisible();
});

Then(
  "не позже чем через {seconds} в окне этапа открыт файл {text}",
  ({ stageWindow }, timeout: number, path: string) =>
    expect(stageWindow.file(path)).toBeVisible({ timeout }),
);

Then(
  "текст файла {value} в окне этапа равен {value}",
  ({ stageWindow }, path: string, text: string) =>
    expect(stageWindow.file(path).locator(".formatted-text")).toHaveText(text),
);

const outsideLaw = "Этот файл не входит в закон";

Then("файл {value} в окне этапа не входит в закон", ({ stageWindow }, path: string) =>
  expect(stageWindow.file(path)).toContainText(outsideLaw),
);

Then("файл {value} в окне этапа входит в закон", async ({ stageWindow }, path: string) => {
  // Пока файл читается, пометки тоже нет.
  await expect(stageWindow.file(path).locator(".formatted-text")).toBeVisible();
  await expect(stageWindow.file(path)).not.toContainText(outsideLaw);
});

/** Текст в блоке виден, но никуда не ведёт. */
async function expectNoLink(window: StageWindow, name: string, text: string, timeout?: number) {
  const block = window.block(name);
  await window.expectText(block, text, timeout);
  await expect(window.linkIn(block, text)).toHaveCount(0);
}

Then(
  "не позже чем через {seconds} текст {text} в блоке {text} не является ссылкой",
  ({ stageWindow }, timeout: number, text: string, block: string) =>
    expectNoLink(stageWindow, block, text, timeout),
);

Then(
  "текст {text} в блоке {text} не является ссылкой",
  ({ stageWindow }, text: string, block: string) => expectNoLink(stageWindow, block, text),
);

Then(
  "не позже чем через {seconds} в блоке {text} есть заголовок {text}",
  ({ stageWindow }, timeout: number, block: string, heading: string) =>
    expect(stageWindow.block(block).getByRole("heading", { name: heading })).toBeVisible({
      timeout,
    }),
);

Then("в блоке {text} нет знаков {value}", async ({ stageWindow }, block: string, signs: string) => {
  await expect(stageWindow.block(block).locator(".formatted-text")).toBeVisible();
  await expect(stageWindow.block(block)).not.toContainText(signs);
});

Then(
  "не позже чем через {seconds} в окне этапа есть текст {text}",
  ({ stageWindow }, timeout: number, text: string) =>
    stageWindow.expectText(stageWindow.window, text, timeout),
);

Then(
  "не позже чем через {seconds} в окне этапа нет текста {text}",
  async ({ stageWindow }, timeout: number, text: string) => {
    // Пока файл или закон задачи читается, этого текста тоже нет.
    const lawText = stageWindow.window.locator(".formatted-text");
    await expect(lawText.or(stageWindow.taskLawSections).first()).toBeVisible({ timeout });
    await expect(stageWindow.window).not.toContainText(text);
  },
);

Then("в окне этапа нет раздела {text}", async ({ stageWindow }, name: string) => {
  await expect(stageWindow.title).toBeVisible();
  await expect(stageWindow.section(name)).toHaveCount(0);
});

Then("в разделе {text} нет текста {text}", async ({ stageWindow }, name: string, text: string) => {
  await stageWindow.expectUnfolded(stageWindow.section(name));
  await expect(stageWindow.section(name)).not.toContainText(text);
});

Then("в блоке {text} нет текста {text}", async ({ stageWindow }, name: string, text: string) => {
  await stageWindow.expectUnfolded(stageWindow.block(name));
  await expect(stageWindow.block(name)).not.toContainText(text);
});

Then("в окне этапа нет картинок", async ({ stageWindow }) => {
  await expect(stageWindow.title).toBeVisible();
  await expect(stageWindow.window.locator("img")).toHaveCount(0);
});

Then("страница не выполнила код из инструкции", async ({ page, stageWindow }) => {
  // Код в тексте есть, и он пометил бы страницу.
  await expect(stageWindow.window).toContainText("globalThis.isHostileCodeRun = true");
  expect(await page.evaluate(() => "isHostileCodeRun" in globalThis)).toBe(false);
});

Then("страница не обращалась к серверу {value}", ({ sentRequests }, server: string) => {
  const hosts = sentRequests.all().map((request) => new URL(request.split(" ")[0] ?? "").hostname);
  expect(hosts).toContain("127.0.0.1");
  expect(hosts.filter((host) => host === server)).toEqual([]);
});

Then(
  "коммит закона в окне этапа совпадает с коммитом конвейера фабрики {value}",
  async ({ pipelineFacts, stageWindow }, project: string) => {
    const { commit } = await pipelineFacts.known(project);
    await expect(stageWindow.window).toContainText(commit.slice(0, 7));
  },
);

When("человек прокручивает окно этапа до конца", async ({ page, stageWindow }) => {
  await expect(stageWindow.block(instructions).locator(".formatted-text")).toBeVisible();
  await stageWindow.title.hover();
  await stageWindow.window.locator(".hall-window-content").hover({ position: { x: 5, y: 5 } });
  await page.mouse.wheel(0, 1_000_000);
});

Then("в окне этапа виден последний знак инструкции", ({ stageWindow }) =>
  expect
    .poll(() =>
      stageWindow
        .block(instructions)
        .locator(".formatted-text p")
        .last()
        .evaluate(isLastLetterShown),
    )
    .toBe(true),
);

Then("в окне этапа видна кнопка {text}", ({ stageWindow }, name: string) =>
  expect(stageWindow.window.getByRole("button", { name, exact: true })).toBeInViewport({
    ratio: 1,
  }),
);
