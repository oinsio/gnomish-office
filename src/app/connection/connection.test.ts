// @vitest-environment jsdom
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { awaitingOf, factoryDetails, knownTasks } from "../../../tests/fixtures/show-office.tsx";
import type { FactoryList } from "../../observation/contract.ts";
import { type Clock, Temporal } from "../../shared/clock.ts";
import { openConnection } from "./connection.ts";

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
  hidden: [],
  brokenHiddenFile: null,
};

/** Подключение, которым управляет тест. */
class FakeSource extends EventTarget {
  isClosed = false;
  close() {
    this.isClosed = true;
  }
  say(event: "alive" | "list" | "details" | "awaiting" | "connected", data: unknown = {}) {
    this.dispatchEvent(new MessageEvent(event, { data: JSON.stringify(data) }));
  }
  breakDown() {
    this.dispatchEvent(new Event("error"));
  }
}

function openTestConnection(canRefresh = false) {
  const sources: FakeSource[] = [];
  const refresh = { tryOnce: vi.fn(() => canRefresh), allowAgain: vi.fn() };
  const openSource = () => {
    const source = new FakeSource();
    sources.push(source);
    return source;
  };
  const connection = openConnection({ openSource, clock: testClock, refresh });
  onTestFinished(connection.close);
  const current = () => {
    const source = sources.at(-1);
    if (!source) throw new Error("Подключения нет");
    return source;
  };
  return { sources, current, refresh, state: connection.store.getState };
}

test("Пока ничего не пришло, страница подключается", () => {
  expect(openTestConnection().state()).toEqual({ status: "connecting", isListUnclear: false });
});

test("Ни одного сообщения за 5 секунд", () => {
  const { state } = openTestConnection();
  vi.advanceTimersByTime(5000);
  expect(state().status).toBe("lost");
});

// Scenario: app/connection / Приложение зависло
test.each([
  ["4,9 секунды", 4900, "connected"],
  ["5 секунд", 5000, "lost"],
])("Приложение зависло: тишина %s", (_case, silence, status) => {
  const { current, state } = openTestConnection();
  current().say("alive");
  vi.advanceTimersByTime(silence);
  expect(state().status).toBe(status);
});

test("Каждое сообщение начинает отсчёт тишины заново", () => {
  const { current, state } = openTestConnection();
  current().say("alive");
  vi.advanceTimersByTime(4000);
  current().say("alive");
  vi.advanceTimersByTime(4000);
  expect(state().status).toBe("connected");
});

// Scenario: app/connection / Список остаётся на экране
test("Список остаётся на экране: сохраняются список и время получения", () => {
  const { current, state } = openTestConnection();
  current().say("list", bakeryList);
  vi.advanceTimersByTime(60_000);
  expect(state()).toEqual({
    status: "lost",
    isListUnclear: false,
    received: { list: bakeryList, receivedAt: Temporal.Instant.from("2026-01-15T14:05:00Z") },
  });
});

test("Подключение оборвалось: паузы между попытками растут до 3 секунд", () => {
  const { sources, current } = openTestConnection();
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
  const { sources, current, state } = openTestConnection();
  current().say("alive");
  vi.advanceTimersByTime(5500);
  expect(sources.map(({ isClosed }) => isClosed)).toEqual([true, false]);
  current().say("alive");
  expect(state().status).toBe("connected");
});

test("Новое подключение тоже зависло, и попытки продолжаются", () => {
  const { sources } = openTestConnection();
  vi.advanceTimersByTime(30_000);
  expect(sources.length).toBeGreaterThan(3);
});

test("Вкладка снова видна после долгой тишины: новая попытка начинается сразу", () => {
  const { sources, current, state } = openTestConnection();
  current().say("alive");
  // Браузер замедлил таймеры скрытой вкладки: время прошло, а таймер не сработал.
  vi.setSystemTime(Date.parse("2026-01-15T14:15:00Z"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(state().status).toBe("lost");
  expect(sources).toHaveLength(2);
});

test("Вкладка снова видна, а связь в порядке: страница не подключается заново", () => {
  const { sources, current, state } = openTestConnection();
  current().say("alive");
  vi.setSystemTime(Date.parse("2026-01-15T14:05:04.999Z"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(state().status).toBe("connected");
  expect(sources).toHaveLength(1);
});

const unclearList = { kind: "новый вид" };

test("Непонятный список: страница обновляется и ничего не говорит", () => {
  const { current, refresh, state } = openTestConnection(true);
  current().say("list", unclearList);
  expect(refresh.tryOnce).toHaveBeenCalledOnce();
  expect(state().isListUnclear).toBe(false);
});

// Scenario: app/connection / Обновление страницы не помогло
test("Обновление страницы не помогло: сообщение исчезает, когда список снова понятен", () => {
  const { current, refresh, state } = openTestConnection();
  current().say("list", unclearList);
  expect(state()).toEqual({ status: "connected", isListUnclear: true });
  expect(refresh.allowAgain).not.toHaveBeenCalled();
  current().say("list", bakeryList);
  expect(state().isListUnclear).toBe(false);
  expect(refresh.allowAgain).toHaveBeenCalledOnce();
});

const bakeryDetails = factoryDetails([{}]);

test("Страница помнит сведения о фабриках, задачи в ожидании и номер подключения", () => {
  const { current, state } = openTestConnection();
  const awaiting = awaitingOf(knownTasks(1));
  current().say("details", bakeryDetails);
  current().say("awaiting", awaiting);
  current().say("connected", { connection: "first" });
  expect(state()).toEqual({
    status: "connected",
    isListUnclear: false,
    details: bakeryDetails,
    awaiting,
    connectionId: "first",
  });
});

// Scenario: app/connection / Обновление страницы не помогло
test("Обновление страницы не помогло: список понятен, а сведения о фабриках нет", () => {
  const { current, refresh, state } = openTestConnection();
  current().say("details", { kind: "новый вид" });
  current().say("list", bakeryList);
  expect(refresh.tryOnce).toHaveBeenCalledWith("details");
  expect(state()).toMatchObject({ isListUnclear: true, received: { list: bakeryList } });
  current().say("details", bakeryDetails);
  expect(state().isListUnclear).toBe(false);
});

test("Подключение оборвалось, пока связь была: до 5 секунд тишины страница ничего не говорит", () => {
  const { current, state } = openTestConnection();
  current().say("alive");
  current().breakDown();
  vi.advanceTimersByTime(4999);
  expect(state().status).toBe("connected");
  vi.advanceTimersByTime(1);
  expect(state().status).toBe("lost");
});

test("Подключения обрываются с самого начала: через 5 секунд связи нет", () => {
  const { current, state } = openTestConnection();
  for (const pauseMs of [500, 1000, 2000]) {
    current().breakDown();
    vi.advanceTimersByTime(pauseMs);
  }
  expect(state().status).toBe("connecting");
  vi.advanceTimersByTime(1500);
  expect(state().status).toBe("lost");
});
