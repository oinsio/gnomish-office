import { expect, type Page } from "@playwright/test";
import { createSharedTab } from "./shared-tab.ts";
import { createStageSections } from "./stage-sections.ts";

const windowName = /^(Этап|Stage) \d+\. /;

/** Кнопки участков в словесном описании цеха и окно этапа, которое они открывают. */
export function createStageWindow(page: Page) {
  const window = page.getByRole("dialog", { name: windowName });

  /** Кнопка участка: `2. implement`. */
  const stationButton = (stage: string) =>
    page
      .getByRole("region", { name: /^(Описание цеха|Workshop description)$/ })
      .getByRole("button", { name: new RegExp(`^\\d+\\. ${stage}$`) });

  const expectOpen = (stage: string) =>
    expect(
      page.getByRole("dialog", { name: new RegExp(`^(Этап|Stage) \\d+\\. ${stage}$`) }),
    ).toHaveCount(1);

  async function open(stage: string) {
    await stationButton(stage).press("Enter");
    await expectOpen(stage);
  }

  async function expectClosed() {
    await expect(page.getByRole("main")).toBeVisible();
    await expect(window).toHaveCount(0);
  }

  /** Переключатель закона: закон для новых задач и законы задач в работе. */
  const lawSwitch = window.getByRole("radiogroup");
  /** Строка переключателя, которую программа чтения с экрана называет этими словами. */
  const lawRow = (text: string) => lawSwitch.getByRole("radio", { name: text, exact: true });

  return {
    ...createStageSections(window),
    ...createSharedTab(window),
    window,
    lawSwitch,
    lawRow,
    /** Слова строк переключателя без коммитов, сверху вниз. */
    lawRowTexts: lawSwitch.locator("label > span:first-of-type"),
    /** Коммит и дата, которые стоят в строке рядом со словами. */
    lawRowCommit: (text: string) =>
      lawSwitch
        .locator("label")
        .filter({ has: page.getByRole("radio", { name: text, exact: true }) })
        .locator(".law-switch-commit"),
    /** Разделы закона задачи. Они появляются, когда приложение прочитало этап из её коммита. */
    taskLawSections: window
      .locator(".hall-window-frame:has(.law-switch label:not(:first-child) input:checked)")
      .getByRole("heading", { level: 3 }),
    title: window.getByRole("heading", { level: 2 }),
    stationButton,
    expectOpen,
    open,
    expectClosed,
  };
}

export type StageWindow = ReturnType<typeof createStageWindow>;
