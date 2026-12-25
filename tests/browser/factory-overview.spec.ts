import { writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { boardAnswer, placeExecutable } from "../fixtures/fake-executable.ts";
import type { Computer } from "../fixtures/office-process.ts";
import { expect, pathField, serve, test } from "./office-page.ts";

/** Регистрирует у проекта клон, в котором лежит подставной исполняемый файл. */
function giveClone(computer: Computer, project: string) {
  computer.create([`code/${project}/`]);
  const clone = computer.at(`code/${project}`);
  writeFileSync(
    computer.at(`.gnomish/projects/${project}/project.yaml`),
    `clones:\n  a: ${clone}\n`,
  );
  return placeExecutable(`${clone}/.gnomish/factory/gnomish`);
}

const refreshButton = (page: Page) => page.getByRole("button", { name: "Обновить", exact: true });

// Scenario: ui/factory-overview / Задачи выбранной фабрики
test("Задачи выбранной фабрики: сто задач, и страница прокручивается", async ({ page, office }) => {
  const tasks = Array.from({ length: 100 }, (_, index) => ({
    id: `github:anna/bakery#${index + 1}`,
    title: `Задача с <b>разметкой</b> ${index + 1}`,
    parkReason: "infra",
  }));
  giveClone(office.computer, "bakery").answerWith(boardAnswer(tasks));
  await page.goto(office.address);
  const rows = page.locator(".awaiting-tasks > li");
  await expect(rows).toHaveCount(100);
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows.last()).toBeInViewport();
  await expect(rows.last()).toContainText("<b>разметкой</b> 100");
});

// Scenario: ui/factory-overview / Обновление с клавиатуры
test("Обновление с клавиатуры: клавиша пробела", async ({ page, office }) => {
  const executable = giveClone(office.computer, "bakery");
  await page.goto(office.address);
  await expect(page.getByText("Вас никто не ждёт")).toBeVisible();
  await refreshButton(page).focus();
  await page.keyboard.press("Space");
  await expect.poll(() => executable.runs().length).toBe(2);
});

const pathOf = (page: Page, name: string) =>
  page.getByRole("group", { name, exact: true }).getByLabel("Путь к исполняемому файлу");

test.describe("Сто фабрик в настройках", () => {
  test.use({ paths: Array.from({ length: 100 }, (_, index) => serve(`shop-${100 + index}`)) });

  // Scenario: ui/factory-executable-settings / Раздел с двумя фабриками
  test("Раздел с двумя фабриками: из ста последняя видна, набранное не теряется", async ({
    page,
    office,
  }) => {
    await page.goto(`${office.address}/settings`);
    await pathOf(page, "shop-199").fill("набранное");
    await expect(pathOf(page, "shop-199")).toBeInViewport();
    // Новые сведения о другой фабрике приходят, пока человек печатает.
    giveClone(office.computer, "shop-100");
    const changed = page.getByRole("group", { name: "shop-100" });
    await expect(changed.getByText("Исполняемый файл фабрики shop-100 найден.")).toBeVisible();
    await expect(pathOf(page, "shop-199")).toHaveValue("набранное");
  });
});

// Scenario: ui/factory-executable-settings / Выбор клона с клавиатуры
test("Выбор клона с клавиатуры: Esc закрывает только список", async ({ page, office }) => {
  giveClone(office.computer, "bakery");
  await page.goto(`${office.address}/settings`);
  await page.getByRole("button", { name: /^Клон: / }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(page).toHaveURL(/\/settings$/);
  await page.keyboard.press("Escape");
  await expect(pathField(page)).toBeVisible();
});

// Scenario: ui/factory-executable-settings / Путь не удалось сохранить
test("Путь не удалось сохранить: программа чтения с экрана получает сообщение", async ({
  page,
  office,
}) => {
  await page.goto(`${office.address}/settings`);
  await expect(pathOf(page, "bakery")).toBeVisible();
  // На месте папки приложения лежит файл, поэтому записать в неё ничего нельзя.
  writeFileSync(office.computer.at(".gnomish-office"), "");
  await pathOf(page, "bakery").fill("gnomish");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toBeVisible();
});
