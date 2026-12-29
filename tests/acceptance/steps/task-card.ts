import { expect } from "@playwright/test";
import { Given, Then, When } from "../scenario-test.ts";
import type { TaskCard } from "../task-card.ts";

When("человек открывает карточку задачи {value}", ({ taskCard }, taskNumber: string) =>
  taskCard.open(taskNumber),
);

Given("открыта карточка задачи {value}", ({ taskCard }, taskNumber: string) =>
  taskCard.open(taskNumber),
);

Then("открыта карточка задачи {value}", ({ taskCard }, taskNumber: string) =>
  taskCard.expectOpen(taskNumber),
);

Then("карточки нет", async ({ page }) => {
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("dialog", { name: /^(Задача|Task) / })).toHaveCount(0);
});

Then("в карточке есть текст {text}", ({ taskCard }, text: string) => taskCard.expectText(text));

Then(
  "не позже чем через {seconds} в карточке есть текст {text}",
  ({ taskCard }, timeout: number, text: string) => taskCard.expectText(text, timeout),
);

Then("в карточке нет текста {text}", ({ taskCard }, text: string) => taskCard.expectNoText(text));

When("человек нажимает кнопку {text}", ({ taskCard }, name: string) =>
  taskCard.card.getByRole("button", { name, exact: true }).click(),
);

When("человек щёлкает мимо окна карточки", ({ taskCard }) => taskCard.clickOutside());

When(
  "человек щёлкает мимо окна карточки по кубу {value}",
  async ({ hallPoints, taskCard }, taskNumber: string) =>
    taskCard.clickOutside(await hallPoints.find(taskNumber)),
);

Given(
  "человек открыл карточку задачи {value} с клавиатуры",
  async ({ page, site, taskCard }, taskNumber: string) => {
    await site.tabTo(taskCard.lineOf(taskNumber));
    await page.keyboard.press("Enter");
    await taskCard.expectOpen(taskNumber);
  },
);

const linkIn = (taskCard: TaskCard, name: string) =>
  taskCard.card.getByRole("link", { name, exact: true });

Then("ссылка {text} ведёт на {value}", ({ taskCard }, name: string, address: string) =>
  expect(linkIn(taskCard, name)).toHaveAttribute("href", address),
);

Then("ссылка {text} открывается в новой вкладке", ({ taskCard }, name: string) =>
  expect(linkIn(taskCard, name)).toHaveAttribute("target", "_blank"),
);

Then("в карточке нет ссылки {text}", async ({ taskCard }, name: string) => {
  await expect(taskCard.card).toBeVisible();
  await expect(linkIn(taskCard, name)).toHaveCount(0);
});

When("человек закрывает карточку", async ({ taskCard }) => {
  await taskCard.closeButton.click();
  await taskCard.expectClosed();
});
