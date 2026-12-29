import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { createTemporaryFolder } from "../../tests/fixtures/temporary-folder.ts";
import { testClock } from "../../tests/fixtures/test-clock.ts";
import type { AwaitingTasks, FactoryDetails, FactoryList } from "./contract.ts";
import { createObservation, type PageListener } from "./observation.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-01-15T12:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

const homes = ["bakery/serve/default", "bakery/serve/second", "weather/serve/default"];

/** Компьютер с тремя фабриками. Клонов у их проектов нет, поэтому программы не запускаются. */
function createComputer() {
  const folder = createTemporaryFolder(homes.map((name) => `.gnomish/projects/${name}/`));
  onTestFinished(folder.remove);
  const at = (path: string) => join(folder.path, path);
  const snapshotOf = (name: string) => at(`.gnomish/projects/${name}/snapshot.json`);
  const write = (name: string, state: string, ageSeconds = 0) => {
    const writtenAt = new Date(Date.now() - ageSeconds * 1000).toISOString();
    const lifecycle = { state };
    writeFileSync(
      snapshotOf(name),
      JSON.stringify({ version: 1, writtenAt, intervalSeconds: 30, lifecycle }),
    );
  };
  return {
    at,
    snapshotOf,
    write,
    observation: createObservation(
      {
        homeFolder: folder.path,
        defaultHome: at(".gnomish"),
        placesFile: at("places.json"),
        hiddenFile: at("hidden.json"),
        settingsFile: at("settings.json"),
        executablesFile: at("executables.json"),
      },
      {},
      testClock,
    ),
  };
}

function openPage({ openPage: open }: ReturnType<typeof createObservation>) {
  const lists: FactoryList[] = [];
  const details: FactoryDetails[] = [];
  const awaiting: AwaitingTasks[] = [];
  const listener: PageListener = {
    acceptList: (message) => lists.push(message),
    acceptDetails: (message) => details.push(message),
    acceptAwaiting: (message) => awaiting.push(message),
    acceptPipelines: () => undefined,
    acceptDocuments: () => undefined,
    acceptLaws: () => undefined,
    acceptTaskLaws: () => undefined,
  };
  const page = open(listener);
  onTestFinished(page.close);
  const statuses = () => details.at(-1)?.factories.map(({ report }) => report.status);
  return { ...page, lists, details, awaiting, statuses };
}

/** Ждёт настоящего чтения файлов и двигает время, пока проверка не пройдёт. */
const eventually = (check: () => void) =>
  vi.waitFor(async () => {
    await vi.advanceTimersByTimeAsync(1000);
    check();
  });

// Scenario: observation/factory-status / У двух фабрик разные состояния
// Scenario: observation/factory-status / Один снимок из двух повреждён
test("У двух фабрик одного проекта разные состояния, а повреждённый снимок не мешает", async () => {
  const { observation, write, snapshotOf } = createComputer();
  write("bakery/serve/default", "running");
  write("bakery/serve/second", "draining");
  writeFileSync(snapshotOf("weather/serve/default"), "{");
  const { statuses } = openPage(observation);
  await eventually(() => expect(statuses()).toEqual(["running", "draining", "unknown"]));
});

// Scenario: observation/factory-status / Один снимок из двух повреждён
test("Повреждены снимки двух фабрик из трёх: третья показана верно", async () => {
  const { observation, write, snapshotOf } = createComputer();
  writeFileSync(snapshotOf("bakery/serve/default"), "{");
  writeFileSync(snapshotOf("bakery/serve/second"), "");
  write("weather/serve/default", "running");
  const { statuses } = openPage(observation);
  await eventually(() => expect(statuses()).toEqual(["unknown", "unknown", "running"]));
});

// Scenario: observation/factory-status / Снимок появился
test("Снимок появился: а потом пропал", async () => {
  const { observation, write, snapshotOf } = createComputer();
  const { statuses, details } = openPage(observation);
  await eventually(() => expect(statuses()?.[0]).toBe("unknown"));
  write("bakery/serve/default", "running");
  await eventually(() => expect(statuses()?.[0]).toBe("running"));
  rmSync(snapshotOf("bakery/serve/default"));
  await eventually(() =>
    expect(details.at(-1)?.factories[0]?.report).toEqual({
      status: "unknown",
      reason: "noSnapshot",
    }),
  );
});

// Scenario: observation/factory-status / Фабрика снова ответила
test("Фабрика снова ответила: и так после каждого состояния", async () => {
  const { observation, write } = createComputer();
  const { statuses } = openPage(observation);
  const steps = [
    ["running", 0, "running"],
    ["running", 100, "unresponsive"],
    ["draining", 0, "draining"],
    ["draining", 100, "unresponsive"],
    ["stopping", 0, "stopping"],
    ["stopped", 100, "stopped"],
    ["running", 0, "running"],
  ] as const;
  for (const [state, age, shown] of steps) {
    write("bakery/serve/default", state, age);
    await eventually(() => expect(statuses()?.[0]).toBe(shown));
  }
});

// Scenario: observation/factory-status / Фабрику остановили при открытой странице
test("Открытых страниц нет: файлы больше не читаются", async () => {
  const { observation, write } = createComputer();
  const first = openPage(observation);
  const second = openPage(observation);
  await eventually(() => expect(second.statuses()?.[0]).toBe("unknown"));
  first.close();
  const receivedBefore = first.details.length;
  write("bakery/serve/default", "running");
  await eventually(() => expect(second.statuses()?.[0]).toBe("running"));
  expect(first.details).toHaveLength(receivedBefore);
  second.close();
  await vi.advanceTimersByTimeAsync(5000);
  expect(vi.getTimerCount()).toBe(0);
});

test("Вторая страница сразу получает всё, что известно", async () => {
  const { observation } = createComputer();
  const first = openPage(observation);
  await eventually(() => expect(first.awaiting.length).toBeGreaterThan(0));
  const { lists, details, awaiting } = openPage(observation);
  expect(lists).toEqual(first.lists.slice(-1));
  expect(details).toEqual(first.details.slice(-1));
  expect(awaiting).toEqual(first.awaiting.slice(-1));
});

test("Просьба без открытых страниц: приложение ищет фабрики один раз и снова ничего не читает", async () => {
  const { observation, at } = createComputer();
  const known = { home: at(".gnomish"), project: "bakery", instanceName: "second" };
  expect(await observation.refreshAwaiting(known)).toEqual({ outcome: "asked" });
  expect(await observation.refreshAwaiting({ ...known, project: "weather" })).toEqual({
    outcome: "refused",
  });
  expect(vi.getTimerCount()).toBe(0);
});
