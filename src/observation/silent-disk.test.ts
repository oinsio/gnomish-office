import { join } from "node:path";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { createTemporaryFolder } from "../../tests/fixtures/temporary-folder.ts";
import type { FolderView, PlaceChange } from "./contract.ts";
import { createDiscovery } from "./discovery.ts";

/** Диск, который отвечает на чтение, только когда разрешит тест. */
const disk = vi.hoisted(() => ({
  folder: "",
  reads: 0,
  asked: Promise.withResolvers<void>(),
  answer: Promise.withResolvers<void>(),
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs/promises")>();
  const waitForDisk = async (path: unknown) => {
    if (!String(path).startsWith(disk.folder)) return;
    disk.reads += 1;
    disk.asked.resolve();
    await disk.answer.promise;
  };
  const stat = async (path: string) => {
    await waitForDisk(path);
    return real.stat(path);
  };
  const realpath = async (path: string) => {
    await waitForDisk(path);
    return real.realpath(path);
  };
  return { ...real, stat, realpath };
});

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function createComputer() {
  const folder = createTemporaryFolder([".gnomish/", "net/gnomish/projects/", "work/projects/"]);
  onTestFinished(folder.remove);
  const at = (path: string) => join(folder.path, path);
  Object.assign(disk, {
    folder: at("net"),
    reads: 0,
    asked: Promise.withResolvers<void>(),
    answer: Promise.withResolvers<void>(),
  });
  const discovery = createDiscovery({
    homeFolder: folder.path,
    defaultHome: at(".gnomish"),
    placesFile: at(".gnomish-office/search-places.json"),
    hiddenFile: at(".gnomish-office/hidden.json"),
  });
  return { at, discovery };
}

/** Что известно о просьбе через `limitMs` после того, как приложение обратилось к диску. */
async function answerWithin(limitMs: number, request: Promise<PlaceChange | FolderView>) {
  await disk.asked.promise;
  await vi.advanceTimersByTimeAsync(limitMs);
  return Promise.race([request, "ответа нет"]);
}

const notResponding = { outcome: "refused", reason: "notResponding" };

async function placesOf({ subscribe }: ReturnType<typeof createDiscovery>) {
  const seen = vi.fn();
  onTestFinished(subscribe(seen));
  await vi.waitFor(() => expect(seen).toHaveBeenCalled());
  return seen.mock.lastCall?.[0].searchPlaces.map(({ home }: { home: string }) => home);
}

// Scenario: observation/search-places / Добавляют папку на зависшем диске
test("Добавляют папку на зависшем диске", async () => {
  const { at, discovery } = createComputer();
  const request = discovery.addPlace(at("net/gnomish"));
  expect(await answerWithin(999, request)).toBe("ответа нет");
  expect(await answerWithin(1, request)).toEqual(notResponding);
  expect(await placesOf(discovery)).toEqual([at(".gnomish")]);
});

test("Добавляют папку на зависшем диске: диск ответил через 0,9 секунды", async () => {
  const { at, discovery } = createComputer();
  const request = discovery.addPlace(at("net/gnomish"));
  await answerWithin(900, request);
  disk.answer.resolve();
  expect(await request).toEqual({ outcome: "changed" });
});

test("Добавляют папку на зависшем диске: диск ответил после отказа", async () => {
  const { at, discovery } = createComputer();
  const path = at("net/gnomish");
  await answerWithin(1000, discovery.addPlace(path));
  disk.answer.resolve();
  expect(await placesOf(discovery)).toEqual([at(".gnomish")]);
  expect(await discovery.addPlace(path)).toEqual({ outcome: "changed" });
});

test("Добавляют папку на зависшем диске: пять раз подряд", async () => {
  const { at, discovery } = createComputer();
  const path = at("net/gnomish");
  await answerWithin(1000, discovery.addPlace(path));
  const repeated = await Promise.all([1, 2, 3, 4].map(() => discovery.addPlace(path)));
  expect(repeated).toEqual([notResponding, notResponding, notResponding, notResponding]);
  expect(disk.reads).toBe(1);
});

// Scenario: observation/search-places / Другое место добавляют после отказа
test("Другое место добавляют после отказа", async () => {
  const { at, discovery } = createComputer();
  await answerWithin(1000, discovery.addPlace(at("net/gnomish")));
  expect(await discovery.addPlace(at("work"))).toEqual({ outcome: "changed" });
  expect(await placesOf(discovery)).toEqual([at(".gnomish"), at("work")]);
});

// Scenario: observation/search-places / Папку на зависшем диске открывают в выборе папки
test("Папку на зависшем диске открывают в выборе папки", async () => {
  const { at, discovery } = createComputer();
  const request = discovery.openFolder(at("net"));
  expect(await answerWithin(1000, request)).toEqual(notResponding);
});

test("Одну папку открывают две страницы сразу: чтение одно, ответ получают обе", async () => {
  const { at, discovery } = createComputer();
  const requests = [discovery.openFolder(at("net")), discovery.openFolder(at("net"))];
  expect(disk.reads).toBe(1);
  disk.answer.resolve();
  const outcomes = (await Promise.all(requests)).map(({ outcome }) => outcome);
  expect(outcomes).toEqual(["opened", "opened"]);
});
