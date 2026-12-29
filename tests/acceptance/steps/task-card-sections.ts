import { readFileSync } from "node:fs";
import { expect, type Locator } from "@playwright/test";
import { Then, When } from "../scenario-test.ts";

const description = "Описание";

Then("в разделе {text} есть текст {text}", ({ taskCard }, name: string, text: string) =>
  taskCard.expectTextIn(name, text),
);

Then("в разделе {text} виден текст {text}", ({ taskCard }, name: string, text: string) =>
  taskCard.expectTextIn(name, text),
);

Then("в разделе {text} не виден текст {text}", ({ taskCard }, name: string, text: string) =>
  taskCard.expectNoTextIn(name, text),
);

Then(
  "не позже чем через {seconds} в разделе {text} есть текст {text}",
  ({ taskCard }, timeout: number, name: string, text: string) =>
    taskCard.expectTextIn(name, text, timeout),
);

Then(
  "в разделе {text} по порядку стоят тексты {texts}",
  ({ taskCard }, name: string, texts: string[]) => taskCard.expectOrderIn(name, texts),
);

Then(
  "не позже чем через {seconds} в разделе {text} по порядку стоят тексты {texts}",
  ({ taskCard }, timeout: number, name: string, texts: string[]) =>
    taskCard.expectOrderIn(name, texts, timeout),
);

Then(
  "не позже чем через {seconds} в карточке по порядку стоят разделы {texts}",
  ({ taskCard }, timeout: number, names: string[]) => taskCard.expectSections(names, timeout),
);

Then("в карточке нет раздела {text}", ({ taskCard }, name: string) =>
  taskCard.expectNoSection(name),
);

Then(
  "не позже чем через {seconds} текст раздела {text} совпадает с файлом {value}",
  ({ taskCard }, timeout: number, name: string, file: string) =>
    expect
      .poll(() => taskCard.section(name).locator("p").textContent(), { timeout })
      .toBe(readFileSync(file, "utf8")),
);

Then("в карточке нет ссылок, кроме {text}", ({ taskCard }, name: string) =>
  expect(taskCard.card.getByRole("link")).toHaveText([name]),
);

Then("в карточке нет картинок", async ({ taskCard }) => {
  await expect(taskCard.card).toBeVisible();
  await expect(taskCard.card.locator("img")).toHaveCount(0);
});

Then("страница не выполнила код из описания", async ({ page, taskCard }) => {
  // Код в описании есть, и он пометил бы страницу.
  await expect(taskCard.section(description)).toContainText("window.codeFromTaskBody = true");
  expect(await page.evaluate(() => "codeFromTaskBody" in window)).toBe(false);
});

const buttonIn = (card: Locator, name: string) => card.getByRole("button", { name, exact: true });

Then("в карточке нет кнопки {text}", async ({ taskCard }, name: string) => {
  await expect(taskCard.card).toBeVisible();
  await expect(buttonIn(taskCard.card, name)).toHaveCount(0);
});

Then("в карточке нет кнопки с текстом {text}", async ({ taskCard }, text: string) => {
  await expect(taskCard.card.getByText(text).first()).toBeVisible();
  await expect(taskCard.card.getByRole("button", { name: text })).toHaveCount(0);
});

Then("в карточке видна кнопка {text}", ({ taskCard }, name: string) =>
  expect(buttonIn(taskCard.card, name)).toBeInViewport({ ratio: 1 }),
);

When("человек прокручивает карточку до конца", async ({ page, taskCard }) => {
  await taskCard.section(description).hover({ position: { x: 5, y: 5 } });
  await page.mouse.wheel(0, 1_000_000);
});

/** Последний знак стоит внутри окна, а не за его краем. */
const isLastLetterShown = (text: Element) => {
  const letters = document.createRange();
  const node = text.lastChild;
  const length = node?.textContent?.length ?? 0;
  if (!node || length === 0) return false;
  letters.setStart(node, length - 1);
  letters.setEnd(node, length);
  const letter = letters.getBoundingClientRect();
  const window = text.closest("dialog")?.getBoundingClientRect();
  return window !== undefined && letter.top >= window.top && letter.bottom <= window.bottom;
};

Then("в карточке виден последний знак описания", ({ taskCard }) =>
  expect
    .poll(() => taskCard.section(description).locator("p").evaluate(isLastLetterShown))
    .toBe(true),
);
