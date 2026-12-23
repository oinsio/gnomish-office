// @vitest-environment jsdom
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import type { FactoryList } from "../../observation/contract.ts";
import { type Clock, Temporal } from "../../shared/clock.ts";
import { openServerLink } from "./server-link.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-01-15T14:05:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

/** Идёт вместе с таймерами, которыми управляет тест. */
const testClock: Clock = {
  now: () => Temporal.Instant.fromEpochMilliseconds(Date.now()),
  timeZone: () => "UTC",
};

const bakeryList: FactoryList = {
  factories: [{ home: "/Users/anna/.gnomish", project: "bakery", instanceName: "default" }],
  neverStartedProjects: [],
  searchPlaces: [],
  brokenPlacesFile: null,
};

/** Подключение, которым управляет тест. */
class FakeSource extends EventTarget {
  isClosed = false;
  close() {
    this.isClosed = true;
  }
  say(event: "alive" | "list", data: unknown = {}) {
    this.dispatchEvent(new MessageEvent(event, { data: JSON.stringify(data) }));
  }
  breakDown() {
    this.dispatchEvent(new Event("error"));
  }
}

function openLink() {
  const sources: FakeSource[] = [];
  const link = openServerLink(() => {
    const source = new FakeSource();
    sources.push(source);
    return source;
  }, testClock);
  onTestFinished(link.close);
  const current = () => {
    const source = sources.at(-1);
    if (!source) throw new Error("Подключения нет");
    return source;
  };
  return { sources, current, state: link.store.getState };
}

test("Пока ничего не пришло, страница подключается", () => {
  expect(openLink().state()).toEqual({ status: "connecting" });
});

test("Ни одного сообщения за 5 секунд", () => {
  const { state } = openLink();
  vi.advanceTimersByTime(5000);
  expect(state().status).toBe("lost");
});

// Scenario: app/connection / Приложение зависло
test.each([
  ["4,9 секунды", 4900, "connected"],
  ["5 секунд", 5000, "lost"],
])("Приложение зависло: тишина %s", (_case, silence, status) => {
  const { current, state } = openLink();
  current().say("alive");
  vi.advanceTimersByTime(silence);
  expect(state().status).toBe(status);
});

test("Каждое сообщение начинает отсчёт тишины заново", () => {
  const { current, state } = openLink();
  current().say("alive");
  vi.advanceTimersByTime(4000);
  current().say("alive");
  vi.advanceTimersByTime(4000);
  expect(state().status).toBe("connected");
});

// Scenario: app/connection / Список остаётся на экране
test("Список остаётся на экране: сохраняются список и время получения", () => {
  const { current, state } = openLink();
  current().say("list", bakeryList);
  vi.advanceTimersByTime(60_000);
  expect(state()).toEqual({
    status: "lost",
    received: { list: bakeryList, receivedAt: Temporal.Instant.from("2026-01-15T14:05:00Z") },
  });
});

test("Подключение оборвалось: паузы между попытками растут до 3 секунд", () => {
  const { sources, current } = openLink();
  const attemptsAfter = [500, 1000, 2000, 3000, 3000].map((pause) => {
    current().breakDown();
    vi.advanceTimersByTime(pause - 1);
    const early = sources.length;
    vi.advanceTimersByTime(1);
    return [early, sources.length];
  });
  expect(attemptsAfter).toEqual([
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
  ]);
});

test("Зависшее подключение закрывается и заменяется новым", () => {
  const { sources, current, state } = openLink();
  current().say("alive");
  vi.advanceTimersByTime(5500);
  expect(sources.map(({ isClosed }) => isClosed)).toEqual([true, false]);
  current().say("alive");
  expect(state().status).toBe("connected");
});

test("Новое подключение тоже зависло, и попытки продолжаются", () => {
  const { sources } = openLink();
  vi.advanceTimersByTime(30_000);
  expect(sources.length).toBeGreaterThan(3);
});

test("Вкладка снова видна после долгой тишины: новая попытка начинается сразу", () => {
  const { sources, current, state } = openLink();
  current().say("alive");
  // Браузер замедлил таймеры скрытой вкладки: время прошло, а таймер не сработал.
  vi.setSystemTime(Date.parse("2026-01-15T14:15:00Z"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(state().status).toBe("lost");
  expect(sources).toHaveLength(2);
});
