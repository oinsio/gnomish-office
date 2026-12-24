import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";
import type { Site } from "../site.ts";

const openDialog = async (site: Site) => {
  await site.openMainPage();
  await site.pickButton.click();
  await expect(site.dialog).toBeVisible();
};

const clickInDialog = (site: Site, name: string) =>
  site.dialog.getByRole("button", { name, exact: true }).click();

const enterFolder = (site: Site, name: string) =>
  site.enterFolder(name, () => clickInDialog(site, name));

Given("открыт выбор папки", async ({ site }) => {
  await openDialog(site);
});

Given("в выборе папки открыта {value}", async ({ computer, site }, path: string) => {
  await openDialog(site);
  await expect(site.dialog.getByText(computer.real(path), { exact: true })).toBeVisible();
});

When("человек открывает выбор папки", async ({ site }) => {
  await openDialog(site);
});

When("человек входит в папку {value}", async ({ site }, name: string) => {
  await enterFolder(site, name);
});

When("человек выбирает открытую папку", async ({ site }) => {
  await clickInDialog(site, "Выбрать эту папку");
});

/** Выбор папки начинается с домашней папки, поэтому входим по очереди в каждую папку пути. */
When("в выборе папки человек доходит до {value}", async ({ site }, path: string) => {
  await openDialog(site);
  for (const name of path.replace("/Users/anna/", "").split("/")) await enterFolder(site, name);
});

Then("в выборе папки открыта {value}", async ({ computer, site }, path: string) => {
  await expect(site.dialog.getByText(computer.real(path), { exact: true })).toBeVisible();
});

Then("в выборе папки видны только {values}", async ({ site }, names: string[]) => {
  await expect(site.dialog.getByRole("listitem")).toHaveText(names);
});

Then("страница говорит, что нет прав на чтение этой папки", async ({ site }) => {
  await expect(site.dialog.getByRole("alert")).toHaveText("Нет прав на чтение этой папки");
});

Then("выбор папки закрыт", async ({ site }) => {
  await expect(site.dialog).toBeHidden();
});

Then("фокус стоит на кнопке выбора папки", async ({ site }) => {
  await expect(site.pickButton).toBeFocused();
});

const secret = "secret-key.pem";

When(
  "приложение получает просьбу показать папку {value}",
  async ({ application, computer }, path: string) => {
    computer.addPath(path, secret);
    await application.start();
    await application.ask("GET", `/api/folders?path=${encodeURIComponent(computer.real(path))}`);
  },
);

Then("содержимое папки не названо", ({ application }) => {
  expect(application.lastAnswer().body).not.toContain(secret);
});
