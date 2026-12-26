import { expect } from "@playwright/test";
import { phrasesOf } from "../model-set-files.ts";
import { Given, Then } from "../scenario-test.ts";

/** Сценарии о выборе фразы говорят об остановленной фабрике и о наборе, который выбран сейчас. */
Given("случай выбирает фразу номер {int}", async ({ device, savedChoices }, number: number) => {
  const count = phrasesOf(savedChoices.lastSaved("model-set") ?? "gnomes", "stopped").length;
  expect(number).toBeLessThanOrEqual(count);
  // Середина отрезка, который достаётся этой фразе, когда фраз столько.
  await device.fixChance((number - 0.5) / count);
});

Then("на стене цеха висит вывеска", async ({ workshopPage }) => {
  await expect(workshopPage.description.bigLine).not.toBeEmpty();
});

Then("на стене цеха нет вывески", async ({ workshopPage }) => {
  await expect(workshopPage.description.area).toBeVisible();
  await expect(workshopPage.description.bigLine).toHaveCount(0);
});

/** Страница отвечает не мгновенно, поэтому к сроку добавлена секунда на опрос. */
const pollingReserveMs = 1000;

Then(
  "не позже чем через {seconds} на стене цеха нет вывески",
  async ({ workshopPage }, limitMs: number) => {
    await expect(workshopPage.description.bigLine).toHaveCount(0, {
      timeout: limitMs + pollingReserveMs,
    });
  },
);

Then("крупная строка вывески {text}", async ({ workshopPage }, text: string) => {
  await expect(workshopPage.description.bigLine).toHaveText(text);
});

Then("мелкая строка вывески {text}", async ({ workshopPage }, text: string) => {
  await expect(workshopPage.description.smallLine).toHaveText(text);
});

Then(
  "не позже чем через {seconds} мелкая строка вывески {text}",
  async ({ workshopPage }, limitMs: number, text: string) => {
    await expect(workshopPage.description.smallLine).toHaveText(text, {
      timeout: limitMs + pollingReserveMs,
    });
  },
);

Then(
  "через {seconds} крупная строка вывески прежняя",
  async ({ page, workshopPage }, delayMs: number) => {
    const { phrase = "" } = workshopPage.remembered;
    expect(phrase).not.toBe("");
    await page.waitForTimeout(delayMs);
    await expect(workshopPage.description.bigLine).toHaveText(phrase);
  },
);
