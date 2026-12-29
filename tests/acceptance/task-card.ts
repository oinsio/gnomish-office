import { expect, type Locator, type Page } from "@playwright/test";
import { usualWaitMs } from "./usual-wait.ts";

const escapeForSearch = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Разделы карточки со сведениями из документов задачи. */
function createCardSections(card: Locator) {
  const section = (name: string) => card.getByRole("region", { name, exact: true });

  /** Текст может быть частью строки: «Попытка 99:». */
  const textIn = (name: string, text: string) =>
    section(name)
      .getByText(new RegExp(escapeForSearch(text)))
      .first();

  const expectTextIn = (name: string, text: string, timeout = usualWaitMs) =>
    expect(textIn(name, text)).toBeVisible({ timeout });

  async function expectNoTextIn(name: string, text: string) {
    await expect(section(name)).toBeVisible();
    await expect(section(name)).not.toContainText(text);
  }

  /**
   * Среди строк раздела есть все эти, и стоят они в таком же порядке. Сценарий называет строку
   * целиком. Если такой строки нет, он назвал её начало: конец зависит от времени или коммита.
   */
  const expectOrderIn = (name: string, texts: readonly string[], timeout = usualWaitMs) =>
    expect
      .poll(
        async () => {
          const lines = await section(name).locator("p, h4, h5").allTextContents();
          const beginnings = texts.filter((text) => !lines.includes(text));
          return lines.flatMap((line) => {
            if (texts.includes(line)) return [line];
            return beginnings.find((text) => line.startsWith(text)) ?? [];
          });
        },
        { timeout },
      )
      .toEqual(texts);

  async function expectNoSection(name: string) {
    // Пока документы читаются, разделов нет никаких, и проверка прошла бы зря.
    await expect(card.getByText("Документы задачи читаются")).toHaveCount(0);
    await expect(section(name)).toHaveCount(0);
  }

  const expectSections = (names: readonly string[], timeout: number) =>
    expect(card.getByRole("heading", { level: 3 })).toHaveText(names, { timeout });

  return { section, expectTextIn, expectNoTextIn, expectOrderIn, expectNoSection, expectSections };
}

/** Карточка задачи глазами человека и строки задач, которые её открывают. */
export function createTaskCard(page: Page) {
  const card = page.getByRole("dialog");

  /** Строка задачи в цехе. Человек находит её клавиатурой или программой чтения с экрана. */
  const lineOf = (taskNumber: string) =>
    page.getByRole("button", { name: new RegExp(`^(Задача|Task) ${taskNumber}[: ]`) });

  const expectOpen = (taskNumber: string) =>
    expect(page.getByRole("dialog", { name: new RegExp(`^(Задача|Task) ${taskNumber}$`) }))
      // В один момент открыто не больше одной карточки.
      .toHaveCount(1);

  async function open(taskNumber: string) {
    await lineOf(taskNumber).press("Enter");
    await expect(card).toBeVisible();
  }

  const expectText = (text: string, timeout = usualWaitMs) =>
    expect(card.getByText(text, { exact: true }).first()).toBeVisible({ timeout });

  async function expectNoText(text: string) {
    await expect(card).toBeVisible();
    await expect(card).not.toContainText(text);
  }

  /** Видимая часть зала, а на странице без зала видимая часть её содержимого. */
  async function visibleArea() {
    const area = await page
      .locator(".workshop-hall")
      .or(page.getByRole("main"))
      .last()
      .boundingBox();
    const screen = page.viewportSize();
    if (!area || !screen) return null;
    const bottom = Math.min(area.y + area.height, screen.height);
    return { x: area.x, y: Math.max(area.y, 0), height: bottom - Math.max(area.y, 0) };
  }

  /** Щелчок в точку зала, которую окно не закрывает. Без точки это левый край зала. */
  async function clickOutside(point?: { x: number; y: number }) {
    const hall = await visibleArea();
    const cardBox = await card.boundingBox();
    if (!hall || !cardBox) throw new Error("Карточка не открыта");
    const { x, y } = point ?? { x: hall.x + 10, y: hall.y + hall.height / 2 };
    const isCovered =
      x >= cardBox.x &&
      x <= cardBox.x + cardBox.width &&
      y >= cardBox.y &&
      y <= cardBox.y + cardBox.height;
    if (isCovered) throw new Error("Эту точку закрывает окно карточки");
    await page.mouse.click(x, y);
  }

  const sections = createCardSections(card);

  return {
    card,
    ...sections,
    clickOutside,
    lineOf,
    expectOpen,
    expectClosed: () => expect(card).toHaveCount(0),
    open,
    expectText,
    expectNoText,
    closeButton: card.getByRole("button", { name: "Закрыть", exact: true }),
  };
}

export type TaskCard = ReturnType<typeof createTaskCard>;
