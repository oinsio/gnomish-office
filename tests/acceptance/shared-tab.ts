import type { Locator } from "@playwright/test";

/** Вкладки окна этапа и вкладка «Общие инструкции». */
export function createSharedTab(window: Locator) {
  const tabs = window.getByRole("tab");
  const tab = (name: string) => window.getByRole("tab", { name, exact: true });
  /** Содержимое выбранной вкладки. */
  const panel = window.getByRole("tabpanel");
  const group = (name: string) => panel.getByRole("region", { name, exact: true });
  /** Блок файла. Его называет путь файла. */
  const file = (path: string) => panel.getByRole("group", { name: path, exact: true });

  return {
    tabs,
    tab,
    panel,
    groups: panel.getByRole("region"),
    group,
    /** Блоки файлов группы сверху вниз. */
    filesOf: (name: string) => group(name).getByRole("group"),
    sharedFile: file,
    /** Кнопка в заголовке блока файла. Она разворачивает и сворачивает его. */
    sharedTitleOf: (path: string) => file(path).getByRole("button", { name: path, exact: true }),
  };
}
