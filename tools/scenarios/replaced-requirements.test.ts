import { expect, test } from "vitest";
import { findReplaced } from "./replaced-requirements.ts";

const ready = `# Цех

### Requirement: Предметы на местах
#### Scenario: Мебель стоит
#### Scenario: В цехе пусто

### Requirement: Подпись участка
#### Scenario: Подпись видна

### Requirement: Доска на стене
#### Scenario: Доска висит
`;
const change = `## ADDED Requirements

### Requirement: Подпись участка
#### Scenario: Подпись видна

## MODIFIED Requirements

### Requirement: Предметы на местах
#### Scenario: В цехе пусто

## REMOVED Requirements

### Requirement: Доска на стене
`;
const done = "- [x] 1.1 Поставить мебель.\n";

test("Законченное изменение заменяет сценарии изменённых и удалённых требований", () => {
  expect(findReplaced(ready, [{ text: change, tasks: done }])).toEqual([
    "Мебель стоит",
    "В цехе пусто",
    "Доска висит",
  ]);
});

test("Пока в изменении есть неотмеченная задача, действует прежний текст", () => {
  const tasks = `${done}- [ ] 1.2 Повесить знамя.\n`;
  expect(findReplaced(ready, [{ text: change, tasks }])).toEqual([]);
});

test.each([
  ["нет файла с задачами", undefined],
  ["в файле нет ни одной задачи", "# Задачи\n"],
])("У изменения %s: действует прежний текст", (_case, tasks) => {
  expect(findReplaced(ready, [{ text: change, tasks }])).toEqual([]);
});
