import { expect, factoryRow, options, pathField, serve, test } from "./office-page.ts";

test.use({ paths: [serve("bakery"), serve("weather", "work/.gnomish")] });

// Scenario: observation/search-places / Человек ввёл верный путь
test("Человек ввёл верный путь", async ({ page, office }) => {
  const added = office.computer.at("work/.gnomish");
  await page.goto(office.address);
  await pathField(page).fill(added);
  await pathField(page).press("Enter");
  await expect(page.getByText(added)).toBeVisible();
  await expect(pathField(page)).toHaveValue("");
  await factoryRow(page).click();
  await expect(options(page)).toHaveText(["bakery", "weather"]);
});

// Scenario: observation/search-places / Неподходящий путь
test("Неподходящий путь", async ({ page, office }) => {
  await page.goto(office.address);
  await pathField(page).fill("/Volumes/none");
  await page.getByRole("button", { name: "Добавить" }).click();
  await expect(page.getByRole("alert")).toHaveText("Такой папки нет");
  await expect(pathField(page)).toHaveValue("/Volumes/none");
});

// Scenario: observation/search-places / Человек находит папку фабрик
test("Человек находит папку фабрик", async ({ page, office }) => {
  await page.goto(office.address);
  await page.getByRole("button", { name: "Выбрать папку" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "work" }).click();
  await dialog.getByRole("button", { name: ".gnomish" }).click();
  const chosen = office.computer.at("work/.gnomish");
  await expect(dialog.getByText(chosen)).toBeVisible();
  await dialog.getByRole("button", { name: "Выбрать эту папку" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("listitem").filter({ hasText: chosen })).toBeVisible();
});

// Scenario: ui/factory-choice / Отмена выбора папки
test("Отмена выбора папки", async ({ page, office }) => {
  await page.goto(office.address);
  const opener = page.getByRole("button", { name: "Выбрать папку" });
  await opener.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.getByRole("listitem")).toHaveCount(1);
});
