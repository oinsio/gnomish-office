import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { testClock } from "../../../tests/fixtures/test-clock.ts";
import { createAskingSchedule } from "./asking-schedule.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2026-01-15T12:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);

/** Расписание, в котором каждый запрос длится `answerSeconds`. Помнит, кого и на какой секунде спросили. */
function createSchedule({ answerSeconds = 0 } = {}) {
  const startedAt = Date.now();
  const asked: [string, number][] = [];
  const schedule = createAskingSchedule((pair) => {
    asked.push([pair, (Date.now() - startedAt) / 1000]);
    if (answerSeconds === 0) return Promise.resolve();
    return new Promise((answer) => setTimeout(answer, answerSeconds * 1000));
  }, testClock);
  onTestFinished(schedule.stop);
  return {
    ...schedule,
    asked,
    /** Все названные фабрики. Те, что названы в `open`, открыты на страницах. */
    follow: (pairs: string[], open: string[] = []) =>
      schedule.follow(new Map(pairs.map((pair) => [pair, open.includes(pair)]))),
    timesOf: (pair: string) => asked.filter(([known]) => known === pair).map(([, time]) => time),
  };
}

const both = ["bakery", "weather"];
const five = ["one", "two", "three", "four", "five"];

// Scenario: observation/awaiting-tasks / Открытую фабрику спрашивают раз в минуту
test("Открытую фабрику спрашивают раз в минуту", async () => {
  const { follow, timesOf } = createSchedule();
  follow(both, ["bakery"]);
  await pass(59);
  expect(timesOf("bakery")).toEqual([0]);
  await pass(1);
  expect(timesOf("bakery")).toEqual([0, 60]);
  expect(timesOf("weather")).toEqual([0]);
});

// Scenario: observation/awaiting-tasks / Открытую фабрику спрашивают раз в минуту
test("Открытую фабрику спрашивают раз в минуту: срок считается от конца запроса", async () => {
  const { follow, timesOf } = createSchedule({ answerSeconds: 5 });
  follow(["bakery"], ["bakery"]);
  await pass(200);
  expect(timesOf("bakery")).toEqual([0, 65, 130, 195]);
});

// Scenario: observation/awaiting-tasks / Остальные фабрики спрашивают раз в 5 минут
test("Остальные фабрики спрашивают раз в 5 минут", async () => {
  const { follow, timesOf } = createSchedule();
  follow(["weather"]);
  await pass(299);
  expect(timesOf("weather")).toEqual([0]);
  await pass(1);
  expect(timesOf("weather")).toEqual([0, 300]);
});

// Scenario: observation/awaiting-tasks / Человек открыл другую фабрику
test("Человек открыл другую фабрику", async () => {
  const { follow, timesOf } = createSchedule();
  follow(both, ["bakery"]);
  await pass(10);
  follow(both, ["weather"]);
  await pass(60);
  expect(timesOf("weather")).toEqual([0, 60]);
  expect(timesOf("bakery")).toEqual([0]);
});

// Scenario: observation/awaiting-tasks / Открытых страниц нет
test("Открытых страниц нет: запусков нет, а когда страницу открыли снова, запуск сразу", async () => {
  const { follow, stop, asked } = createSchedule();
  follow(["bakery"], ["bakery"]);
  await pass(10);
  stop();
  await pass(300);
  expect(asked).toEqual([["bakery", 0]]);
  follow(["bakery"]);
  expect(asked).toEqual([
    ["bakery", 0],
    ["bakery", 310],
  ]);
});

// Scenario: observation/awaiting-tasks / Пять фабрик открыты на пяти страницах
test("Пять фабрик открыты на пяти страницах", async () => {
  const { follow, asked } = createSchedule();
  follow(five, five);
  expect(asked.map(([pair]) => pair)).toEqual(five);
  await pass(100);
  expect(asked.slice(5)).toEqual([
    ["one", 60],
    ["two", 80],
    ["three", 100],
  ]);
});

// Scenario: observation/awaiting-tasks / Пять фабрик открыты на пяти страницах
test("Пять фабрик открыты на пяти страницах: вторая ждёт 20 секунд после первой", async () => {
  const { follow, timesOf } = createSchedule();
  follow(both, both);
  await pass(79);
  expect(timesOf("weather")).toEqual([0]);
  await pass(1);
  expect(timesOf("weather")).toEqual([0, 80]);
});

// Scenario: observation/awaiting-tasks / Пять фабрик открыты на пяти страницах
test("Пять фабрик открыты на пяти страницах: одной открытой фабрике потолок не мешает", async () => {
  const { follow, timesOf } = createSchedule();
  follow(["bakery"], ["bakery"]);
  await pass(180);
  expect(timesOf("bakery")).toEqual([0, 60, 120, 180]);
});

// Scenario: observation/awaiting-tasks / Пять фабрик открыты на пяти страницах
test("Пять фабрик открыты на пяти страницах: закрытая вышла из очереди", async () => {
  const { follow, timesOf } = createSchedule();
  follow(both, both);
  await pass(70);
  follow(both, ["bakery"]);
  await pass(60);
  expect(timesOf("bakery")).toEqual([0, 60, 120]);
  expect(timesOf("weather")).toEqual([0]);
});

// Scenario: observation/awaiting-tasks / Пять фабрик открыты на пяти страницах
test("Пять фабрик открыты на пяти страницах: долгий запрос первой не задерживает вторую", async () => {
  const { follow, timesOf } = createSchedule({ answerSeconds: 50 });
  follow(both, both);
  await pass(130);
  expect(timesOf("bakery")).toEqual([0, 110]);
  expect(timesOf("weather")).toEqual([0, 130]);
});

// Scenario: observation/awaiting-tasks / Просьба во время запроса
test("Просьба во время запроса: расписание тоже не начинает второй запрос", async () => {
  const { follow, timesOf } = createSchedule({ answerSeconds: 100 });
  follow(["bakery"], ["bakery"]);
  await pass(230);
  follow(["bakery"], ["bakery"]);
  await pass(20);
  expect(timesOf("bakery")).toEqual([0, 160]);
});

// Scenario: observation/awaiting-tasks / Событие фабрики не ждёт очереди
test("Событие фабрики не ждёт очереди: и просьба человека тоже", async () => {
  const { follow, askAfterEvent, askNow, asked } = createSchedule();
  follow(five, five);
  await pass(60);
  expect(asked.at(-1)).toEqual(["one", 60]);
  askAfterEvent("five");
  askNow("four");
  expect(asked.slice(-2)).toEqual([
    ["five", 60],
    ["four", 60],
  ]);
});

// Scenario: observation/awaiting-tasks / Просьба во время запроса
test("Просьба во время запроса: второго запроса нет", async () => {
  const { follow, askNow, timesOf } = createSchedule({ answerSeconds: 5 });
  follow(["bakery"], ["bakery"]);
  await pass(1);
  askNow("bakery");
  askNow("bakery");
  await pass(30);
  expect(timesOf("bakery")).toEqual([0]);
});

// Scenario: observation/awaiting-tasks / Просьба во время запроса
test("Просьба во время запроса: событие фабрики повторяет запрос один раз сразу после конца", async () => {
  const { follow, askAfterEvent, timesOf } = createSchedule({ answerSeconds: 5 });
  follow(["bakery"], ["bakery"]);
  await pass(1);
  askAfterEvent("bakery");
  askAfterEvent("bakery");
  await pass(30);
  expect(timesOf("bakery")).toEqual([0, 5]);
});

test("Страницу закрыли во время запроса: новый не начинается, даже если фабрика отпустила задачу", async () => {
  const { follow, askAfterEvent, stop, timesOf } = createSchedule({ answerSeconds: 5 });
  follow(["bakery"], ["bakery"]);
  askAfterEvent("bakery");
  stop();
  await pass(600);
  expect(timesOf("bakery")).toEqual([0]);
});

test("Клон поменяли и вернули во время запроса: два запроса об одном клоне одновременно не идут", async () => {
  const { follow, timesOf } = createSchedule({ answerSeconds: 5 });
  follow(["bakery"], ["bakery"]);
  await pass(1);
  follow(["runner"], ["runner"]);
  follow(["bakery"], ["bakery"]);
  await pass(10);
  expect(timesOf("bakery")).toEqual([0]);
  await pass(55);
  expect(timesOf("bakery")).toEqual([0, 65]);
});

test("Просьба о фабрике, за которой не следят, ничего не запускает", () => {
  const { askNow, askAfterEvent, asked } = createSchedule();
  askNow("bakery");
  askAfterEvent("bakery");
  expect(asked).toEqual([]);
});
