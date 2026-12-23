import { join } from "node:path";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { createTemporaryFolder } from "../../tests/fixtures/temporary-folder.ts";
import type { FactoryList } from "./contract.ts";
import { createDiscovery } from "./discovery.ts";
import { type FactoryHomeContents, readFactoryHome } from "./factory-discovery/factory-home.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function createComputer(paths: string[]) {
  const folder = createTemporaryFolder(paths);
  onTestFinished(folder.remove);
  return {
    root: folder.path,
    at: (path: string) => join(folder.path, path),
    settings: {
      homeFolder: folder.path,
      defaultHome: join(folder.path, ".gnomish"),
      placesFile: join(folder.path, ".gnomish-office/search-places.json"),
    },
  };
}

type Settings = Parameters<typeof createDiscovery>[0];

function watch(settings: Settings, readHome = readFactoryHome) {
  const discovery = createDiscovery(settings, readHome);
  const lists: FactoryList[] = [];
  const stop = discovery.subscribe((list) => lists.push(list));
  onTestFinished(stop);
  return { discovery, lists, stop };
}

const factoryNames = (list: FactoryList | undefined) => list?.factories.map((f) => f.project);

// Scenario: observation/factory-discovery / Одинаковые имена в разных папках
test("Одинаковые имена в разных папках", async () => {
  const computer = createComputer([
    ".gnomish/projects/bakery/serve/default/",
    "work/projects/bakery/serve/default/",
  ]);
  const { discovery, lists } = watch(computer.settings);
  await discovery.addPlace(computer.at("work"));
  await vi.waitFor(() =>
    expect(lists.at(-1)?.factories).toEqual([
      { home: computer.at(".gnomish"), project: "bakery", instanceName: "default" },
      { home: computer.at("work"), project: "bakery", instanceName: "default" },
    ]),
  );
});

// Scenario: observation/factory-discovery / Внешний диск отключён
test("Внешний диск отключён: остальные места видны", async () => {
  const computer = createComputer([".gnomish/projects/bakery/serve/default/", "work/projects/"]);
  const { discovery, lists } = watch(computer.settings, async (home) =>
    home === computer.at("work")
      ? { ...(await readFactoryHome(computer.at("missing"))) }
      : readFactoryHome(home),
  );
  await discovery.addPlace(computer.at("work"));
  await vi.waitFor(() => expect(lists.at(-1)?.searchPlaces).toHaveLength(2));
  expect(factoryNames(lists.at(-1))).toEqual(["bakery"]);
  expect(lists.at(-1)?.searchPlaces.map((place) => place.availability)).toEqual([
    "available",
    "notFound",
  ]);
});

const silence = new Promise<FactoryHomeContents>(() => undefined);

// Scenario: observation/factory-discovery / Диск не отвечает
test("Диск не отвечает", async () => {
  const computer = createComputer([".gnomish/projects/bakery/serve/default/", "net/projects/"]);
  const { discovery, lists } = watch(computer.settings, (home) =>
    home === computer.at("net") ? silence : readFactoryHome(home),
  );
  await vi.waitFor(() => expect(lists).toHaveLength(1));
  await discovery.addPlace(computer.at("net"));
  await vi.advanceTimersByTimeAsync(1000);
  await vi.waitFor(() => expect(lists.at(-1)?.searchPlaces).toHaveLength(2));
  expect(factoryNames(lists.at(-1))).toEqual(["bakery"]);
  expect(lists.at(-1)?.searchPlaces[1]).toMatchObject({
    home: computer.at("net"),
    availability: "notResponding",
  });
});

test("Молчащее место читается не больше одного раза одновременно", async () => {
  const computer = createComputer([".gnomish/"]);
  const readHome = vi.fn(() => silence);
  const { lists } = watch(computer.settings, readHome);
  await vi.waitFor(() => expect(readHome).toHaveBeenCalled());
  await vi.advanceTimersByTimeAsync(5000);
  expect(readHome).toHaveBeenCalledTimes(1);
  expect(lists).toHaveLength(1);
});

test("Список не присылается повторно, пока ничего не изменилось", async () => {
  const computer = createComputer([".gnomish/projects/bakery/serve/default/"]);
  const readHome = vi.fn(readFactoryHome);
  const { lists } = watch(computer.settings, readHome);
  await vi.waitFor(async () => {
    await vi.advanceTimersByTimeAsync(1000);
    expect(readHome.mock.calls.length).toBeGreaterThan(2);
  });
  expect(lists).toHaveLength(1);
});

test("Когда никто не смотрит, папки не читаются", async () => {
  const computer = createComputer([".gnomish/"]);
  const readHome = vi.fn(readFactoryHome);
  const { lists, stop } = watch(computer.settings, readHome);
  await vi.waitFor(() => expect(lists).toHaveLength(1));
  stop();
  const callsBefore = readHome.mock.calls.length;
  await vi.advanceTimersByTimeAsync(5000);
  expect(readHome).toHaveBeenCalledTimes(callsBefore);
});

test("Вторая страница сразу получает готовый список", async () => {
  const computer = createComputer([".gnomish/projects/bakery/serve/default/"]);
  const { discovery, lists } = watch(computer.settings);
  await vi.waitFor(() => expect(lists).toHaveLength(1));
  const secondPage = vi.fn();
  onTestFinished(discovery.subscribe(secondPage));
  expect(secondPage).toHaveBeenCalledWith(lists[0]);
});

test("Страница быстро переподключилась: место читается не чаще раза в секунду", async () => {
  const computer = createComputer([".gnomish/"]);
  const readHome = vi.fn(readFactoryHome);
  const discovery = createDiscovery(computer.settings, readHome);
  discovery.subscribe(vi.fn())();
  discovery.subscribe(vi.fn())();
  const lists = vi.fn();
  onTestFinished(discovery.subscribe(lists));
  await vi.waitFor(() => expect(lists).toHaveBeenCalled());
  expect(readHome).toHaveBeenCalledTimes(1);
});
