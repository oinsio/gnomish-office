import { test as base, expect, type Page } from "@playwright/test";
import { offerEmptyScene } from "../fixtures/empty-scene.ts";
import {
  type Computer,
  createComputer,
  findFreePort,
  type Office,
  startOffice,
} from "../fixtures/office-process.ts";
import { drawRarely, leaveCanvasEmpty } from "../fixtures/rare-frames.ts";

type RunningOffice = {
  computer: Computer;
  address: string;
  /** Завершает приложение, как человек клавишами Ctrl-C. */
  stop: () => Promise<void>;
  start: () => Promise<void>;
};

/** Путь к записям фабрики. По нему приложение её находит. */
export const serve = (project: string, home = ".gnomish") =>
  `${home}/projects/${project}/serve/default/`;

/** Приложение на временном компьютере. Папки перечислены в `paths` каждого теста. */
export const test = base.extend<{ paths: string[]; office: RunningOffice }>({
  paths: [[serve("bakery")], { option: true }],
  context: async ({ context }, use) => {
    await drawRarely(context);
    await leaveCanvasEmpty(context);
    await offerEmptyScene(context, () => false);
    await use(context);
  },
  office: async ({ paths }, use) => {
    const computer = createComputer(paths);
    const port = await findFreePort();
    let office: Office = await startOffice(computer, port);
    const stop = async () => {
      office.signal("SIGINT");
      await office.finished;
    };
    const start = async () => {
      office = await startOffice(computer, port);
    };
    await use({ computer, address: office.address, stop, start });
    await office.close();
    computer.remove();
  },
});

export { expect };

export const factoryRow = (page: Page) => page.getByRole("button", { name: /^Фабрика: / });
export const options = (page: Page) => page.getByRole("option");
/** Названия вариантов без сведений, которые стоят рядом с ними. */
export const optionNames = (page: Page) => options(page).locator(".choice-name");
export const pathField = (page: Page) => page.getByLabel("Путь к папке фабрик");
