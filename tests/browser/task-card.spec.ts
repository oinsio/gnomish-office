import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Page } from "@playwright/test";
import { boardAnswer, placeExecutable } from "../fixtures/fake-executable.ts";
import { createGitClone } from "../fixtures/git-clone.ts";
import type { Computer } from "../fixtures/office-process.ts";
import { pipelineFiles, simplePipeline } from "../fixtures/pipeline-files.ts";
import { writtenAttempt, writtenState, writtenTask } from "../fixtures/written-documents.ts";
import { expect, serve, test } from "./office-page.ts";

const longName = "Очень длинное название задачи. ".repeat(10).trim();

/** Фабрика `bakery` ведёт задачу 170, а задача 155 с длинным названием ждёт человека. */
function openBakery(computer: Computer) {
  const clone = computer.at("code/bakery");
  const files = Array.from(
    pipelineFiles(simplePipeline(["specify", "implement"])),
    ([path, text]) => [`.gnomish/${path}`, text] as const,
  );
  const git = createGitClone(clone);
  git.commitTo("main", new Map(files));
  git.knowMainBranch();
  const waiting = { id: "github:anna/bakery#155", title: longName, parkReason: "infra" };
  placeExecutable(`${clone}/.gnomish/factory/gnomish`).answerWith(boardAnswer([waiting]));
  writeFileSync(computer.at(".gnomish/projects/bakery/project.yaml"), `clones:\n  a: ${clone}\n`);
  const task = { taskId: "github:anna/bakery#170", stage: "implement", attempt: 0 };
  const snapshot = computer.at(`${serve("bakery")}snapshot.json`);
  mkdirSync(dirname(snapshot), { recursive: true });
  writeFileSync(
    snapshot,
    JSON.stringify({
      version: 1,
      writtenAt: new Date(),
      intervalSeconds: 30,
      lifecycle: { state: "running", reason: null },
      slots: { capacity: 1, entries: [task] },
    }),
  );
}

const card = (page: Page) => page.getByRole("dialog");
const closeButton = (page: Page) => card(page).getByRole("button", { name: "Закрыть" });

async function openCard(page: Page, address: string, taskNumber: string) {
  await page.goto(address);
  await page.getByRole("button", { name: "Войти в цех" }).click();
  await page.getByRole("button", { name: `Задача ${taskNumber}:` }).press("Enter");
  await expect(card(page)).toBeVisible();
}

test.beforeEach(({ office }) => openBakery(office.computer));

// Scenario: ui/task-card / После выхода из цеха карточки нет
test("Страницу обновили при открытой карточке: карточки нет", async ({ page, office }) => {
  await openCard(page, office.address, "170");
  await page.reload();
  // Без видеокарты цех строится дольше обычных пяти секунд, поэтому предел здесь общий на весь тест.
  await page.getByRole("button", { name: "Задача 170:" }).waitFor({ state: "attached" });
  await expect(card(page)).toHaveCount(0);
});

// Scenario: ui/task-card / Три способа закрыть карточку
test("Человек выделил текст и отпустил кнопку за краем окна: карточка открыта", async ({
  page,
  office,
}) => {
  await openCard(page, office.address, "170");
  const text = await card(page).getByText("Этап: 2. implement").boundingBox();
  if (!text) throw new Error("Текста в карточке нет");
  await page.mouse.move(text.x + 60, text.y + 5);
  await page.mouse.down();
  await page.mouse.move(100, text.y + 5, { steps: 5 });
  await page.mouse.up();
  expect(await page.evaluate(() => String(getSelection()))).not.toBe("");
  await expect(card(page)).toBeVisible();
});

// Scenario: ui/task-card / Три способа закрыть карточку
test("Человек щёлкнул по тексту и нажал Esc: карточка закрыта, цех открыт", async ({
  page,
  office,
}) => {
  await openCard(page, office.address, "170");
  await card(page).getByText("В работе").click();
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/workshop/);
});

/** Прокручиваемая часть окна. Выбор встаёт на неё, чтобы её можно было прокрутить клавишами. */
const scrolledPart = (page: Page) => card(page).locator(".hall-window-content");

// Scenario: ui/task-card / Выбор не выходит из окна
test("Выбор ходит по кругу в обе стороны", async ({ page, office }) => {
  await openCard(page, office.address, "170");
  await expect(closeButton(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(card(page).getByRole("link", { name: "Открыть в трекере" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(closeButton(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(scrolledPart(page)).toBeFocused();
});

// Scenario: ui/task-card / Выбор не выходит из окна
test("Человек щёлкнул по названию окна: Shift+Tab не уводит выбор из окна", async ({
  page,
  office,
}) => {
  await openCard(page, office.address, "170");
  await card(page).getByRole("heading", { name: "Задача 170" }).click();
  await page.keyboard.press("Shift+Tab");
  await expect(card(page).locator(":focus")).toHaveCount(1);
});

// Scenario: ui/task-card / Задача перешла на другой этап при открытой карточке
test("Пришли новые документы: место прокрутки прежнее", async ({ page, office }) => {
  const ref = "refs/heads/gnomish/github-anna-bakery-170";
  const taskId = "github:anna/bakery#170";
  const git = createGitClone(office.computer.at("code/bakery"));
  const attempts = Array.from({ length: 60 }, (_, round) =>
    writtenAttempt(taskId, "specify", round),
  );
  const record = (count: number) =>
    new Map([
      [".gnomish-task/task.json", JSON.stringify(writtenTask(taskId))],
      [".gnomish-task/state.json", JSON.stringify(writtenState(attempts.slice(0, count)))],
    ]);
  git.addCommit(ref, record(59));
  await openCard(page, office.address, "170");
  await expect(card(page).getByText("Попытка 58:")).toBeAttached();
  await scrolledPart(page).evaluate((element) => element.scrollTo(0, 400));
  git.addCommit(ref, record(60));
  await expect(card(page).getByText("Попытка 59:")).toBeAttached();
  expect(await scrolledPart(page).evaluate((element) => element.scrollTop)).toBe(400);
});

// Scenario: scene/cube-choice / Строки обходятся по порядку
test("Shift+Tab переводит выбор на предыдущую строку", async ({ page, office }) => {
  await openCard(page, office.address, "170");
  await page.keyboard.press("Escape");
  const waiting = page.getByRole("button", { name: "Задача 155:" });
  await expect(waiting).toBeAttached();
  await page.keyboard.press("Shift+Tab");
  await expect(waiting).toBeFocused();
});

// Scenario: ui/task-card / Название из документа задачи и ссылка
test("Название из 300 знаков показано целиком, кнопка «Закрыть» видна", async ({
  page,
  office,
}) => {
  await openCard(page, office.address, "155");
  await expect(card(page).getByText(longName)).toBeInViewport({ ratio: 1 });
  await expect(closeButton(page)).toBeInViewport({ ratio: 1 });
});
