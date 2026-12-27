import { expect, test } from "vitest";
import { Temporal } from "../../shared/clock.ts";
import { translateRoundLine } from "./round-format.ts";

/** Образец настоящей записи о проверке, в котором заменены имена. */
const written = {
  version: 1,
  type: "roundOutcome",
  at: "2026-12-16T09:28:27.963969Z",
  taskId: "github:anna/bakery#170",
  stage: "implement",
  attempt: 2,
  executor: "shell@built-in",
  role: "verdict",
  status: "completed",
  check: 1,
  severity: "blocking",
};
const read = (changed: Record<string, unknown> = {}) =>
  translateRoundLine(JSON.stringify({ ...written, ...changed }));

const work = {
  taskNumber: "170",
  stage: "implement",
  attempt: 2,
  at: Temporal.Instant.from("2026-12-16T09:28:27.963969Z"),
};

// Scenario: observation/finished-rounds / Закончилась проверка котёнка
test("Закончилась проверка: известны номер и то, что исход неизвестен", () => {
  expect(read()).toEqual({
    ...work,
    kind: "checkFinished",
    keeper: null,
    checkIndex: 1,
    outcome: "unknown",
    isAdvisory: false,
  });
  expect(read({ severity: "advisory" })).toMatchObject({ isAdvisory: true });
});

// Scenario: observation/finished-rounds / Гном закончил круг работы
test("Гном закончил круг работы", () => {
  const round = { role: "transform", check: undefined, severity: undefined };
  expect(read(round)).toEqual({ ...work, kind: "workRoundFinished" });
});

// Scenario: observation/finished-rounds / Круг кончился сбоем
// Scenario: observation/finished-rounds / Запись о круге в незнакомом формате
// Scenario: observation/finished-rounds / В записи о круге не назван этап
test.each([
  ["номер проверки не число", { check: "1" }],
  ["номер проверки не назван", { check: undefined }],
  ["роль незнакома", { role: "review" }],
  ["итог другой", { status: "failed/infrastructure" }],
  ["формат 2", { version: 2 }],
  ["строка другого вида", { type: "sweepTick" }],
  ["нет задачи", { taskId: undefined }],
  ["задача пуста", { taskId: "" }],
  ["нет этапа", { stage: undefined }],
  ["этап пуст", { stage: "" }],
  ["нет попытки", { attempt: undefined }],
  ["попытка отрицательная", { attempt: -1 }],
  ["время не похоже на время", { at: "вчера" }],
])("Строка пропущена: %s", (_case, changed) => {
  expect(read(changed)).toBeUndefined();
});
