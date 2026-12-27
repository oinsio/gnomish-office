import { expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import type { TaskObservation } from "../../workshop/task-observation.ts";
import { createObservedWork } from "./observed-work.ts";

const minute = (minutes: number) => Temporal.Instant.from("2026-01-15T12:00:00Z").add({ minutes });

const roundOf = (taskNumber: string, minutes = 0): TaskObservation => ({
  kind: "workRoundFinished",
  taskNumber,
  stage: "implement",
  attempt: 2,
  at: minute(minutes),
});

// Scenario: observation/finished-rounds / Гном закончил круг работы
test("Наблюдения каждой задачи отдельно", () => {
  const work = createObservedWork();
  work.accept(roundOf("170"));
  work.accept(roundOf("171"));
  work.accept(roundOf("170", 5));
  expect(work.of("170")).toEqual([roundOf("170"), roundOf("170", 5)]);
  expect(work.of("7")).toEqual([]);
});

// Scenario: workshop/stage-progress / Запись о прошлой попытке
test("Фабрика передала задачу человеку и взяла снова: прежние круги забыты", () => {
  const work = createObservedWork();
  work.accept(roundOf("170"));
  work.accept(roundOf("171"));
  work.endWork("170", minute(1));
  work.endWork("7", minute(1));
  work.accept(roundOf("170", 2));
  expect(work.of("170")).toEqual([roundOf("170", 2)]);
  work.endWork("170", minute(1));
  expect(work.of("170")).toEqual([roundOf("170", 2)]);
  work.endWork("170", minute(2));
  expect(work.of("170")).toEqual([]);
  expect(work.of("171")).toEqual([roundOf("171")]);
});

// Scenario: workshop/stage-progress / Запись о прошлой попытке
test("Время без пояса с концом работы не сравнить: такие наблюдения целы", () => {
  const work = createObservedWork();
  const { at: _, ...round } = { ...roundOf("170"), at: null };
  work.accept({ ...round, kind: "attemptStarted", localTime: null });
  work.endWork("170", minute(1));
  expect(work.of("170")).toHaveLength(1);
});

// Scenario: observation/factory-log / Проверка началась при открытом цехе
test("Задачи нет в снимке, записанном раньше: наблюдения о ней целы до второго снимка", () => {
  const work = createObservedWork();
  work.accept(roundOf("170"));
  work.forgetMissing(new Set(), "первый");
  work.forgetMissing(new Set(), "первый");
  expect(work.of("170")).toHaveLength(1);
  work.forgetMissing(new Set(["170"]), "второй");
  work.forgetMissing(new Set(), "третий");
  expect(work.of("170")).toHaveLength(1);
  work.forgetMissing(new Set(), "четвёртый");
  expect(work.of("170")).toEqual([]);
});
