import { expect } from "@playwright/test";
import { Then } from "../scenario-test.ts";

Then("страница не показывает {text}", async ({ page, site }, text: string) => {
  // Сначала убеждаемся, что раздел, в котором этот текст мог бы стоять, вообще показан.
  const isSettings = site.address() === "/settings";
  // Без фабрик раздел настроек готов, когда страница узнала, что их нет.
  const readySettings = site.factoryGroups.or(page.getByText("Фабрик не найдено")).first();
  await expect(isSettings ? readySettings : site.heading).toBeVisible();
  await expect(page.getByText(text, { exact: true })).toHaveCount(0);
});

Then(
  "страница не говорит, что фабрику проекта {value} ещё не запускали",
  async ({ page, site }, project: string) => {
    await expect(site.factoryRow).toBeVisible();
    await expect(page.getByText(`Фабрику проекта ${project} ещё не запускали.`)).toHaveCount(0);
  },
);

Then("страница говорит, что фабрика {value} скрыта", async ({ page }, name: string) => {
  await expect(page.getByText(`Фабрика ${name} скрыта.`)).toBeVisible();
});

Then("страница говорит, что вернуть её можно в настройках", async ({ page }) => {
  await expect(page.getByText("Вернуть её можно в настройках.")).toBeVisible();
});

Then("на странице есть кнопка настроек в подсказке о скрытых фабриках", async ({ page, site }) => {
  await site.hiddenHint.getByRole("button", { name: "Открыть настройки" }).click();
  await expect(page).toHaveURL(/\/settings$/);
});

Then("на странице нет подсказки о скрытых фабриках", async ({ site }) => {
  await expect(site.heading).toHaveText("Фабрик не найдено");
  await expect(site.hiddenHint).toHaveCount(0);
});
