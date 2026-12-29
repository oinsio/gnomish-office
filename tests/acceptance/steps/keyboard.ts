import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";

When("человек нажимает клавишу {value}", ({ page }, key: string) => page.keyboard.press(key));

When(
  "человек переводит выбор с клавиатуры на строку задачи {value}",
  ({ site, taskCard }, taskNumber: string) => site.tabTo(taskCard.lineOf(taskNumber)),
);

Given(
  "выбор с клавиатуры стоит на строке задачи {value}",
  ({ site, taskCard }, taskNumber: string) => site.tabTo(taskCard.lineOf(taskNumber)),
);

Then("выбор с клавиатуры стоит на строке задачи {value}", ({ taskCard }, taskNumber: string) =>
  expect(taskCard.lineOf(taskNumber)).toBeFocused(),
);

Then("программа чтения с экрана находит кнопку {text}", ({ page }, name: string) =>
  expect(page.getByRole("button", { name, exact: true })).toHaveCount(1),
);

When("человек нажимает клавишу {value} {int} раз", async ({ page }, key: string, count: number) => {
  for (let press = 0; press < count; press += 1) await page.keyboard.press(key);
});

Then("выбор с клавиатуры стоит внутри окна карточки", ({ taskCard }) =>
  expect(taskCard.card.locator(":focus")).toHaveCount(1),
);

Then("выбор с клавиатуры стоит на кнопке {text}", ({ page }, name: string) =>
  expect(page.getByRole("button", { name, exact: true })).toBeFocused(),
);

Then("программа чтения с экрана находит диалог {text}", ({ page }, name: string) =>
  expect(page.getByRole("dialog", { name, exact: true })).toBeVisible(),
);

Given("выбор с клавиатуры стоит на кнопке {text}", ({ page }, name: string) =>
  page.getByRole("button", { name, exact: true }).focus(),
);
