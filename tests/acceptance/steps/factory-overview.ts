import { expect } from "@playwright/test";
import { Then, When } from "../scenario-test.ts";
import { textIn } from "../texts.ts";

const says = textIn("main");

const incomplete =
  "Список может быть неполным, потому что Gnomish Factory называет не больше 100 задач.";

Then("страница говорит, что список задач в ожидании может быть неполным", ({ page }) =>
  says(page, incomplete),
);

Then(
  "страница не говорит, что список задач в ожидании может быть неполным",
  async ({ page, site }) => {
    await expect(site.tasks.first()).toBeVisible();
    await expect(page.getByText("неполным")).toHaveCount(0);
  },
);

Then("страница говорит, что это задачи всего проекта {value}", ({ page }, project: string) =>
  says(page, `Это задачи всего проекта ${project}.`),
);

Then(
  "страница говорит, что исполняемый файл фабрики {value} завершился с ошибкой",
  ({ page }, name: string) => says(page, `Исполняемый файл фабрики ${name} завершился с ошибкой.`),
);

Then("страница показывает сообщение исполняемого файла {value}", ({ page }, message: string) =>
  says(page, message),
);

Then(
  "страница говорит, что исполняемый файл фабрики {value} ответил в незнакомом формате {value}",
  ({ page }, name: string, version: string) =>
    says(page, `Исполняемый файл фабрики ${name} ответил в незнакомом формате ${version}.`),
);

Then(
  "страница говорит, что ответ исполняемого файла фабрики {value} не удалось разобрать",
  ({ page }, name: string) =>
    says(page, `Ответ исполняемого файла фабрики ${name} не удалось разобрать.`),
);

Then("заголовок вкладки {text}", async ({ page }, title: string) => {
  await expect(page).toHaveTitle(title);
});

Then("страница советует зарегистрировать клон командой {value}", ({ page }, command: string) =>
  says(page, command),
);

Then("на странице есть кнопка настроек в подсказке о задачах в ожидании", async ({ site }) => {
  await expect(site.settingsHint).toBeVisible();
});

Then("на странице нет кнопки настроек в подсказке о задачах в ожидании", async ({ site }) => {
  await expect(site.overview).toBeVisible();
  await expect(site.settingsHint).toHaveCount(0);
});

When("человек переходит в настройки по кнопке из подсказки", async ({ site }) => {
  await site.settingsHint.click();
});
