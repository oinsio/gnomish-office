import { expect, test } from "vitest";
import { readSpecifications } from "../scenarios/spec-files.ts";
import { findNewOrChanged } from "./changed-scenarios.ts";

const bell = "openspec/specs/app/bell/spec.md";
const addBell = "openspec/changes/add-bell";

const spec = `# Колокольчик

### Requirement: Звук
Колокольчик должен (MUST) звенеть.

#### Scenario: Звонок
- **WHEN** проходит <срок>
- **THEN** колокольчик звенит

| срок |
|---|
| минута |

#### Scenario: Тишина
- **WHEN** проходит час
- **THEN** ничего не меняется
`;

/** Изменение заменяет требование, и сценарий «Звонок» получает новый текст. */
const replacement = `## MODIFIED Requirements

### Requirement: Звук

#### Scenario: Звонок
- **WHEN** проходит секунда
- **THEN** колокольчик звенит
`;

type Files = Record<string, string>;
const readFiles = (files: Files) => readSpecifications(new Map(Object.entries(files)));
const choose = (before: Files, now: Files) => findNewOrChanged(readFiles(before), readFiles(now));

// Scenario: tooling/check-layers / Изменён текст одного сценария
test.each([
  ["изменилась строка таблицы примеров", ["| минута |", "| сутки |"], ["app/bell / Звонок"]],
  ["изменилось только описание требования", ["звенеть.", "молчать."], []],
  ["сценарий переименован", ["Scenario: Тишина", "Scenario: Покой"], ["app/bell / Покой"]],
  ["добавлена пустая строка в конце сценария", ["| минута |\n", "| минута |\n\n"], []],
])("Изменён текст одного сценария: %s", (_case, [from = "", to = ""], expected) => {
  expect(choose({ [bell]: spec }, { [bell]: spec.replace(from, to) })).toEqual(expected);
});

// Scenario: tooling/check-layers / Изменён текст одного сценария
test("Изменён текст одного сценария: сценарий удалён", () => {
  const shorter = spec.slice(0, spec.indexOf("#### Scenario: Тишина"));
  expect(choose({ [bell]: spec }, { [bell]: shorter })).toEqual([]);
});

/** Файлы проекта, в котором у изменения отмечено или не отмечено две задачи. */
const withTasks = (first: string, second: string) => ({
  [bell]: spec,
  [`${addBell}/specs/app/bell/spec.md`]: replacement,
  [`${addBell}/tasks.md`]: `- [${first}] 1.1 Сделать. Сценарии: «Звонок»\n- [${second}] 1.2 Описать\n`,
});

// Scenario: tooling/check-layers / Отмечена задача изменения
test("Отмечена задача изменения: она последняя, и прежний сценарий заменён", () => {
  expect(choose(withTasks(" ", "x"), withTasks("x", "x"))).toEqual(["app/bell / Звонок"]);
});

// Scenario: tooling/check-layers / Отмечена задача изменения
test("Отмечена задача изменения: последняя не называет сценариев, а прежние убраны", () => {
  expect(choose(withTasks("x", " "), withTasks("x", "x"))).toEqual([]);
});

// Scenario: tooling/check-layers / Отмечена задача изменения
test("Отмечена задача изменения: отметку сняли", () => {
  const before = { ...withTasks("x", " "), [bell]: "# Колокольчик\n" };
  expect(choose(before, { ...withTasks(" ", " "), [bell]: "# Колокольчик\n" })).toEqual([]);
});
