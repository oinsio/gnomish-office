import { test as base, expect, type Page } from "@playwright/test";
import {
  type Computer,
  createComputer,
  findFreePort,
  type Office,
  startOffice,
} from "../fixtures/office-process.ts";

type RunningOffice = {
  computer: Computer;
  address: string;
  /** Завершает приложение, как человек клавишами Ctrl-C. */
  stop: () => Promise<void>;
  start: () => Promise<void>;
};

/** Приложение на временном компьютере. Папки перечислены в `paths` каждого теста. */
export const test = base.extend<{ paths: string[]; office: RunningOffice }>({
  paths: [[".gnomish/projects/bakery/serve/default/"], { option: true }],
  office: async ({ paths }, use) => {
    const computer = createComputer(paths);
    const port = await findFreePort();
    let office: Office = await startOffice(computer, port);
    await use({
      computer,
      address: office.address,
      stop: async () => {
        office.signal("SIGINT");
        await office.finished;
      },
      start: async () => {
        office = await startOffice(computer, port);
      },
    });
    await office.close();
    computer.remove();
  },
});

export { expect };

export const serve = (project: string, home = ".gnomish") =>
  `${home}/projects/${project}/serve/default/`;

export const factoryRow = (page: Page) => page.getByRole("button", { name: /^Фабрика: / });
export const options = (page: Page) => page.getByRole("option");
export const heading = (page: Page) => page.getByRole("heading", { level: 1 });
export const pathField = (page: Page) => page.getByLabel("Путь к папке фабрик");

export async function chooseFactory(page: Page, name: string) {
  await factoryRow(page).click();
  await page.getByRole("option", { name, exact: true }).click();
}
