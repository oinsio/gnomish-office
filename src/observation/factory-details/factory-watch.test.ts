import { join } from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";
import { factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { testClock } from "../../../tests/fixtures/test-clock.ts";
import type { FactoryDetails } from "../contract.ts";
import { createExecutables } from "../factory-executable/executables.ts";
import { createPages, type Page } from "../open-pages/open-pages.ts";
import { createFactoryWatch } from "./factory-watch.ts";

/** Клонов у проектов нет, поэтому исполняемые файлы не запускаются. */
function createWatch() {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  const pages = createPages();
  const pipelines = {
    follow: vi.fn(),
    setCheckInterval: vi.fn(),
    stop: vi.fn(),
    stopPrograms: vi.fn(),
  };
  const watch = createFactoryWatch({
    pages,
    executables: createExecutables({
      homeFolder: folder.path,
      executablesFile: join(folder.path, "executables.json"),
    }),
    startBoard: vi.fn(),
    pipelines,
    clock: testClock,
  });
  onTestFinished(watch.stop);

  function openPage() {
    const details: FactoryDetails[] = [];
    const page: Page = {
      openFactory: undefined,
      listener: {
        acceptList: () => undefined,
        acceptDetails: (message) => details.push(message),
        acceptAwaiting: () => undefined,
        acceptPipelines: () => undefined,
      },
    };
    pages.add(page);
    return { details, close: () => pages.remove(page) };
  }
  return { watch, pipelines, openPage };
}

test("Фабрик нет: наблюдение за конвейерами всё равно начинается", () => {
  const { watch, pipelines } = createWatch();
  watch.follow(factoryList([]));
  expect(pipelines.follow).toHaveBeenCalledExactlyOnceWith([]);
});

test("Фабрики есть: конвейеры узнают о них после чтения сведений", async () => {
  const { watch, pipelines } = createWatch();
  watch.follow(factoryList([factory("bakery")]));
  expect(pipelines.follow).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(pipelines.follow).toHaveBeenCalled());
  expect(pipelines.follow.mock.lastCall?.[0]).toMatchObject([{ factory: factory("bakery") }]);
});

test("Последнюю страницу закрыли и открыли новую: сведения о тех же фабриках приходят снова", async () => {
  const { watch, pipelines, openPage } = createWatch();
  const first = openPage();
  watch.follow(factoryList([factory("bakery")]));
  await vi.waitFor(() => expect(first.details).toHaveLength(1));
  first.close();
  watch.stop();
  expect(pipelines.stop).toHaveBeenCalledOnce();
  const second = openPage();
  watch.follow(factoryList([factory("bakery")]));
  await vi.waitFor(() => expect(second.details).toHaveLength(1));
});
