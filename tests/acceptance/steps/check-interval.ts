import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { expect } from "@playwright/test";
import type { Application } from "../application.ts";
import { Given, Then, When } from "../scenario-test.ts";
import type { Site } from "../site.ts";
import { textIn } from "../texts.ts";

const settingsFile = "/Users/anna/.gnomish-office/settings.json";
const brokenContent = '{"version":1,"pipelineCheck';
const says = textIn("main");

const isNumber = (value: string) => value.trim() !== "" && !Number.isNaN(Number(value));

/** Просьба мимо страницы. Число уходит числом, а всё остальное текстом. */
async function askInterval(application: Application, value: string) {
  await application.start();
  const seconds = isNumber(value) ? Number(value) : value;
  await application.ask("POST", "/api/check-interval", { seconds });
}

/** Набирает промежуток в поле и ждёт ответа приложения. */
async function typeInterval(site: Site, value: string) {
  await site.enterSettings();
  await site.intervalField.fill(value);
  await site.intervalField.press("Enter");
}

Given("человек задал промежуток сверки конвейера {seconds}", async ({ application, site }, ms) => {
  await askInterval(application, String(ms / 1000));
  expect(JSON.parse(application.lastAnswer().body)).toEqual({ outcome: "accepted" });
  if (!site.isOpen()) await application.stop("SIGINT");
});

Given("приложение не может записать файл с настройками приложения", ({ computer }) => {
  const folder = dirname(computer.real(settingsFile));
  mkdirSync(folder);
  chmodSync(folder, 0o500);
});

Given("файл с настройками приложения содержит неверные данные", ({ computer }) => {
  mkdirSync(dirname(computer.real(settingsFile)));
  writeFileSync(computer.real(settingsFile), brokenContent);
});

Given("страница настроек открыта в двух окнах", async ({ secondSite, site }) => {
  for (const window of [site, secondSite]) {
    await window.enterSettings();
    await expect(window.intervalField).toBeVisible();
  }
});

When("человек задаёт промежуток сверки конвейера {seconds}", ({ site }, ms: number) =>
  typeInterval(site, String(ms / 1000)),
);

When("человек задаёт промежуток сверки конвейера {seconds} в первом окне", ({ site }, ms: number) =>
  typeInterval(site, String(ms / 1000)),
);

When(
  "приложение просят задать промежуток сверки конвейера {value}",
  async ({ application, page, site }, value: string) => {
    if (!site.isOpen()) return askInterval(application, value);
    const answered = page.waitForResponse(/\/api\/check-interval$/);
    await typeInterval(site, value);
    const answer = await answered;
    application.remember({ status: answer.status(), body: await answer.text() });
  },
);

When("человек набирает в поле промежутка сверки {value}", async ({ site }, text: string) => {
  site.attempt.buttons = [site.intervalButton, site.intervalField];
  site.attempt.reason =
    "Менять промежуток сверки этапов можно, только когда есть связь с приложением.";
  if (await site.intervalField.isEnabled()) await site.intervalField.fill(text);
});

When("человек нажимает «Сохранить» у промежутка сверки", async ({ site }) => {
  if (await site.intervalButton.isEnabled()) await site.intervalButton.click();
});

When("человек клавишей Tab доходит до поля промежутка сверки", ({ site }) =>
  site.tabTo(site.intervalField),
);

Then("приложение отказывает", ({ application }) => {
  const { body } = application.lastAnswer();
  expect(JSON.parse(body).outcome).toMatch(/^(refused|notSaved)$/);
});

/** Промежуток, который прислало приложение. */
Then(
  "промежуток сверки конвейера равен {int} секундам",
  async ({ application }, seconds: number) => {
    const events = await application.readFound();
    await expect.poll(() => events.pipelines()?.checkIntervalSeconds).toBe(seconds);
  },
);

Then(
  "не позже чем через {seconds} во втором окне промежуток сверки конвейера равен {int} секундам",
  async ({ secondSite }, timeout: number, seconds: number) => {
    await expect(secondSite.intervalField).toHaveValue(String(seconds), { timeout });
  },
);

Then("в поле промежутка сверки написано {value}", async ({ site }, text: string) => {
  await site.enterSettings();
  await expect(site.intervalField).toHaveValue(text);
});

Then(
  "страница говорит, что промежуток сверки должен быть целым числом от 10 до 3600 секунд",
  ({ page }) => says(page, "Промежуток должен быть целым числом от 10 до 3600 секунд."),
);

Then("страница говорит, что сохранить промежуток сверки не удалось", async ({ page }) => {
  await expect(page.getByRole("alert")).toContainText("Не удалось сохранить промежуток");
});

Then("страница называет файл с настройками приложения", async ({ computer, page, site }) => {
  await site.enterSettings();
  await expect(page.getByText(computer.real(settingsFile))).toBeVisible();
});

Then(
  "страница говорит, что до исправления файла менять промежуток сверки нельзя",
  async ({ page, site }) => {
    const reason = "Пока его не исправят, менять промежуток сверки нельзя.";
    await expect(page.getByText(reason)).toBeVisible();
    await expect(site.intervalField).toBeDisabled();
  },
);

Then("содержимое файла с настройками приложения прежнее", ({ computer }) => {
  expect(readFileSync(computer.real(settingsFile), "utf8")).toBe(brokenContent);
});
