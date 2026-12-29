import { expect, type Page } from "@playwright/test";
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

  return {
    ...createStageSections(window),
    window,
    /** Переключатель закона: закон для новых задач и законы задач в работе. */
    lawSwitch: window.getByRole("radiogroup"),
    title: window.getByRole("heading", { level: 2 }),
    stationButton,
    expectOpen,
    open,
    expectClosed,
  };
}

export type StageWindow = ReturnType<typeof createStageWindow>;
