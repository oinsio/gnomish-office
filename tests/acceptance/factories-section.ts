import type { Page } from "@playwright/test";

/** То, что человек находит в разделе «Фабрики» страницы настроек, кроме клона и исполняемого файла. */
export function findInFactoriesSection(page: Page) {
  const section = page.locator(".factories-section");
  const factory = (name: string) => section.getByRole("group", { name, exact: true });
  const neverStarted = section.locator(".never-started > li");
  const hiddenRecords = section.locator(".hidden-records > li");
  const named = (name: string) => ({ has: page.getByText(name, { exact: true }) });
  const interval = section.locator(".check-interval");
  const stages = (name: string) => factory(name).locator(".stages > li");
  const stage = (name: string, stageName: string) =>
    stages(name).filter({ has: page.locator(".stage-name", { hasText: exactly(stageName) }) });
  return {
    sectionHeading: section.getByRole("heading", { level: 2 }),
    hideFactoryButton: (name: string) => factory(name).getByRole("button", { name: /^Скрыть/ }),
    hideProjectButton: (name: string) =>
      neverStarted.filter(named(name)).getByRole("button", { name: /^Скрыть/ }),
    hiddenRecords,
    hiddenNames: hiddenRecords.locator(".record-name"),
    hiddenRecord: (name: string) => hiddenRecords.filter(named(name)),
    returnButton: (name: string) =>
      hiddenRecords.filter(named(name)).getByRole("button", { name: /^Вернуть/ }),
    stagesLine: (name: string) => factory(name).locator(".stages-line"),
    stages,
    stageNames: (name: string) => stages(name).locator(".stage-name"),
    stage,
    /** Название этапа в списке. Оно открывает окно этапа. */
    stageButton: (name: string, stageName: string) =>
      stage(name, stageName).getByRole("button", { name: stageName, exact: true }),
    checks: (name: string, stageName: string) => stage(name, stageName).locator(".checks > li"),
    checkInList: (name: string, label: string) =>
      factory(name)
        .locator(".checks > li")
        .filter({ has: page.locator(".check-name", { hasText: exactly(label) }) }),
    intervalField: interval.getByRole("textbox"),
    intervalButton: interval.getByRole("button"),
  };
}

const exactly = (text: string) => new RegExp(`^${RegExp.escape(text)}$`);
