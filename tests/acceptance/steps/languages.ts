import { existsSync } from "node:fs";
import { expect } from "@playwright/test";
import en from "../../../src/ui/locales/en.json" with { type: "json" };
import ru from "../../../src/ui/locales/ru.json" with { type: "json" };
import { Given, Then, When } from "../scenario-test.ts";

const connected = { en: en.connection.connected, ru: ru.connection.connected };

Given("браузер настроен на языки {values}", async ({ page }, languages: string[]) => {
  await page.addInitScript((preferred) => {
    Object.defineProperty(navigator, "languages", { get: () => preferred });
  }, languages);
});

Given("человек раньше выбрал язык {value}", async ({ site }, name: string) => {
  await site.chooseLanguage(name);
  await site.close();
});

Given("человек ещё не выбирал язык", ({ site }) => {
  expect(site.isOpen()).toBe(false);
});

Given("в браузере сохранён выбор языка {value}", async ({ page }, code: string) => {
  await page.addInitScript((saved) => {
    localStorage.setItem("gnomish-office.language", JSON.stringify(saved));
  }, code);
});

Given("в приложении нет языка {value}", ({ application }, code: string) => {
  expect(application.locales.has(`${code}.json`)).toBe(false);
  expect(existsSync(`src/ui/locales/${code}.json`)).toBe(false);
});

Given("браузер запрещает странице хранить данные", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("Хранить нельзя", "SecurityError");
      },
    });
  });
});

const nativeNames: Record<string, string> = { ru: "Русский", en: "English" };

Given("интерфейс на языке {value}", async ({ page, site }, code: string) => {
  await site.visit("/settings");
  if ((await page.locator("html").getAttribute("lang")) !== code) {
    await site.chooseLanguage(nativeNames[code] ?? code);
  }
  await expect(page.locator("html")).toHaveAttribute("lang", code);
});

When("человек открывает список языков", async ({ site }) => {
  await site.openLanguages();
});

When("человек выбирает язык {value}", async ({ site }, name: string) => {
  await site.chooseLanguage(name);
});

Then("интерфейс на языке {value}", async ({ page }, code: keyof typeof connected) => {
  await expect(page.locator("html")).toHaveAttribute("lang", code);
  await expect(page.getByRole("status")).toHaveText(connected[code]);
});

Then("язык страницы для браузера {value}", async ({ page }, code: string) => {
  await expect(page.locator("html")).toHaveAttribute("lang", code);
});

Then("язык не меняется, пока страница открыта", async ({ page }) => {
  const language = await page.locator("html").getAttribute("lang");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", language ?? "");
  await expect(page.getByRole("status")).toHaveText(connected.en);
});

Then("вместо {text} страница показывает {text}", async ({ page }, before: string, now: string) => {
  await expect(page.getByText(now, { exact: true })).toBeVisible();
  await expect(page.getByText(before, { exact: true })).toHaveCount(0);
});

Then("на главной странице открыта фабрика {value}", async ({ page, site }, project: string) => {
  await page.getByRole("button", { name: "Back" }).click();
  await expect(site.heading).toHaveText(project);
});
