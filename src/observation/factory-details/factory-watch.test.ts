import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";
import { factory, factoryList } from "../../../tests/fixtures/factory-lists.ts";
import { knownPipeline, pipelinesOf } from "../../../tests/fixtures/show-office.tsx";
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
  const documents = { followFactories: vi.fn(), followTasks: vi.fn(), stopPrograms: vi.fn() };
  const laws = {
    followFactories: vi.fn(),
    followStages: vi.fn(),
    readFile: vi.fn(),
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
    documents,
    laws,
    taskLaws: { followFactories: vi.fn() },
    lawStages: { followFactories: vi.fn() },
    clock: testClock,
  });
  onTestFinished(watch.stop);

  function openPage() {
    const details: FactoryDetails[] = [];
    const page: Page = {
      openFactory: undefined,
      openTask: undefined,
      openStage: undefined,
      openLawSwitch: undefined,
      listener: {
        acceptList: () => undefined,
        acceptDetails: (message) => details.push(message),
        acceptAwaiting: () => undefined,
        acceptPipelines: () => undefined,
        acceptDocuments: () => undefined,
        acceptLaws: () => undefined,
        acceptTaskLaws: () => undefined,
      },
    };
    pages.add(page);
    return { details, close: () => pages.remove(page) };
  }
  return { watch, pipelines, openPage, home: folder.path, pages };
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

// Scenario: workshop/stage-progress / О проверках ничего не известно
test("Конвейер прочитан позже задач: ход этапа страница узнаёт раньше конвейера", async () => {
  const { watch, home, pages } = createWatch();
  const bakery = { ...factory("bakery"), home };
  const folder = join(home, "projects/bakery/serve/default");
  mkdirSync(folder, { recursive: true });
  const snapshot = {
    version: 1,
    writtenAt: "2026-01-15T12:00:00Z",
    intervalSeconds: 30,
    lifecycle: { state: "running" },
    slots: { capacity: 1, entries: [{ taskId: "x#170", stage: "implement", attempt: 1 }] },
  };
  writeFileSync(join(folder, "snapshot.json"), JSON.stringify(snapshot));
  const told: string[] = [];
  const listener = {
    acceptList: () => undefined,
    acceptDetails: ({ factories }: FactoryDetails) =>
      told.push(`ход: ${factories[0]?.tasksInProgress?.[0]?.work?.progress}`),
    acceptAwaiting: () => undefined,
    acceptPipelines: () => told.push("конвейер"),
    acceptDocuments: () => undefined,
    acceptLaws: () => undefined,
    acceptTaskLaws: () => undefined,
  };
  pages.add({
    openFactory: undefined,
    openTask: undefined,
    openStage: undefined,
    openLawSwitch: undefined,
    listener,
  });
  watch.follow(factoryList([bakery]));
  await vi.waitFor(() => expect(told).toEqual(["ход: undefined"]));
  watch.acceptPipelines(pipelinesOf([bakery, knownPipeline(["implement"])]));
  expect(told).toEqual(["ход: undefined", "ход: working", "конвейер"]);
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

test("Последнюю страницу закрыли, а конвейер прочитан позже: новая страница не получает старых сведений", async () => {
  const { watch, openPage } = createWatch();
  const first = openPage();
  watch.follow(factoryList([factory("bakery")]));
  await vi.waitFor(() => expect(first.details).toHaveLength(1));
  first.close();
  watch.stop();
  const second = openPage();
  watch.acceptPipelines(pipelinesOf([factory("bakery"), knownPipeline(["implement"])]));
  expect(second.details).toEqual([]);
});
