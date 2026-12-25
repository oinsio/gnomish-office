import { expect, test } from "vitest";
import { describeMissed } from "./describe-missed.ts";

const launch = { capability: "app/launch", name: "Обычный запуск" };
const bell = { capability: "app/bell", name: "Звонок" };
const onlyBell = () => ({ kind: "some" as const, capabilities: ["app/bell"] });
const missedLaunch = "Отбор по правке пропустил бы: app/launch / Обычный запуск\n";

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("Упало два сценария: пропуском назван только тот, которого отбор не выбрал бы", () => {
  expect(describeMissed([bell, launch], onlyBell)).toBe(missedLaunch);
});

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("Все сценарии прошли: о пропусках ничего не написано, и отбор не считается", () => {
  const choose = () => {
    throw new Error("Отбор не нужен");
  };
  expect(describeMissed([], choose)).toBe("");
});

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("Отбор для ветки дал все сценарии: о пропусках ничего не написано", () => {
  const because = { path: "package.json", isDeleted: false };
  expect(describeMissed([launch], () => ({ kind: "all", because }))).toBe("");
});

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("Упали два примера одного сценария: он назван один раз", () => {
  expect(describeMissed([launch, launch], onlyBell)).toBe(missedLaunch);
});

// Scenario: tooling/check-layers / Упал сценарий, которого отбор не выбрал бы
test("В ветке только документы, а сценарий упал: он назван пропуском", () => {
  expect(describeMissed([launch], () => ({ kind: "documentsOnly" }))).toBe(missedLaunch);
});
