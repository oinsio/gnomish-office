import { expect, test } from "vitest";
import { listRunnable, readSpecifications } from "../scenarios/spec-files.ts";
import { chosenScenarios } from "./choose-by-change.ts";

const describe = (...scenarios: string[]) =>
  `# Возможность\n\n### Requirement: Звук\n\n${scenarios
    .map((name) => `#### Scenario: ${name}\n- **WHEN** ${name}\n\n`)
    .join("")}`;

/** Сценарии, которые выполняются, если изменён файл с неизвестным влиянием, а остальная правка требует `linked`. */
function chooseFrom(files: Record<string, string>, ...linked: string[]) {
  const runnable = listRunnable(readSpecifications(new Map(Object.entries(files))));
  const unknown = { path: "package.json", isDeleted: false };
  return chosenScenarios({ kind: "some", linked, unknown }, runnable);
}

const bell = { "openspec/specs/app/bell/spec.md": describe("Звонок", "Тишина") };
const launch = { "openspec/specs/app/launch/spec.md": describe("Запуск") };
const exceptions = (...names: string[]) => ({
  "openspec/test-exceptions.md": names
    .map((name) => `- app/bell / ${name} => src/bell/bell.test.ts\n`)
    .join(""),
});

// Scenario: tooling/check-layers / Влияние файла неизвестно
test("Влияние файла неизвестно: первый сценарий возможности записан в исключения", () => {
  expect(chooseFrom({ ...bell, ...launch, ...exceptions("Звонок") })).toEqual([
    "app/bell / Тишина",
    "app/launch / Запуск",
  ]);
});

// Scenario: tooling/check-layers / Влияние файла неизвестно
test("Влияние файла неизвестно: все сценарии возможности записаны в исключения", () => {
  expect(chooseFrom({ ...bell, ...launch, ...exceptions("Звонок", "Тишина") })).toEqual([
    "app/launch / Запуск",
  ]);
});

// Scenario: tooling/check-layers / Влияние файла неизвестно
test("Влияние файла неизвестно: возможность описывают и готовая спецификация, и изменение", () => {
  const change = {
    "openspec/changes/add-bell/specs/app/bell/spec.md": describe("Громкий звонок"),
    "openspec/changes/add-bell/tasks.md":
      "- [x] 1.1 Раз. Сценарии: «Громкий звонок»\n- [ ] 1.2 Два\n",
  };
  expect(chooseFrom({ ...change, ...bell })).toEqual(["app/bell / Звонок"]);
});

// Scenario: tooling/check-layers / Изменён текст одного сценария
test("Изменён текст одного сценария: он выполняется вместе с первым в своей возможности", () => {
  expect(chooseFrom({ ...bell, ...launch }, "app/bell / Тишина")).toEqual([
    "app/bell / Тишина",
    "app/bell / Звонок",
    "app/launch / Запуск",
  ]);
});

// Scenario: tooling/check-layers / Неизвестный файл вместе с понятной правкой
test("Неизвестный файл вместе с понятной правкой: связанный сценарий назван один раз", () => {
  expect(chooseFrom(bell, "app/bell / Звонок")).toEqual(["app/bell / Звонок"]);
});
