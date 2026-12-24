import { expect, test } from "vitest";
import { chooseWaiting, readExceptions, readTasks } from "./scenario-selection.ts";

const tasks = `## 1. Причина остановки

- [x] 1.1 Показать причину (FR1). Сценарии: «Гном просит помощи», «Причина неизвестна».
- [ ] 1.2 Показать время (FR2). Сценарии: «Прошла минута».
`;
const scenarios = ["Гном просит помощи", "Причина неизвестна", "Прошла минута", "Новый сценарий"];

test("Пока изменение в работе, ждут сценарии неотмеченных задач и ещё не распределённые", () => {
  expect(chooseWaiting(scenarios, tasks)).toEqual(["Прошла минута", "Новый сценарий"]);
});

test("Сценарий из двух задач ждёт, пока не отмечены обе", () => {
  const shared = `${tasks}- [ ] 1.3 Закончить. Сценарии: «Гном просит помощи».\n`;
  expect(chooseWaiting(["Гном просит помощи"], shared)).toEqual(["Гном просит помощи"]);
});

test("Когда все задачи отмечены, не ждёт ни один сценарий", () => {
  expect(chooseWaiting(scenarios, tasks.replaceAll("[ ]", "[x]"))).toEqual([]);
});

test("Без файла tasks.md ждут все сценарии", () => {
  expect(chooseWaiting(scenarios, undefined)).toEqual(scenarios);
});

test("Сценарием задачи считается только название после слова «Сценарии:»", () => {
  const quoting = "- [ ] 1.1 Показать надпись «Новый сценарий».\n- [x] 1.2 Готово.\n";
  const named = "- [x] 1.3 Готово. Сценарии: «Новый сценарий».\n";
  expect(chooseWaiting(["Новый сценарий"], quoting + named)).toEqual([]);
});

test("Задачи называют строку, отметку и сценарии", () => {
  expect(readTasks(tasks)).toEqual([
    { line: 3, isDone: true, scenarios: ["Гном просит помощи", "Причина неизвестна"] },
    { line: 4, isDone: false, scenarios: ["Прошла минута"] },
  ]);
});

test("Исключения называют сценарий и файл с тестом", () => {
  const file = `# Исключения

Пояснение для человека.

- app/run-from-github / Вышла новая версия => tests/package/run-from-github.test.ts
`;
  expect(readExceptions(file)).toEqual([
    {
      line: 5,
      text: "- app/run-from-github / Вышла новая версия => tests/package/run-from-github.test.ts",
      scenario: "app/run-from-github / Вышла новая версия",
      testFile: "tests/package/run-from-github.test.ts",
    },
  ]);
});

test.each([
  ["файл не назван", "- app/launch / Обычный запуск"],
  ["вместо файла слова", "- app/launch / Обычный запуск => снимок экрана"],
  ["другой знак списка", "* app/launch / Обычный запуск => tests/launch.test.ts"],
])("Непонятное исключение не пропадает молча: %s", (_case, text) => {
  expect(readExceptions(`${text}\n`)).toEqual([{ line: 1, text }]);
});
