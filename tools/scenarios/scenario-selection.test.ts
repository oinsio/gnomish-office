import { expect, test } from "vitest";
import { chooseWaiting, readExceptions } from "./scenario-selection.ts";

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

test("Исключения называют сценарий и способ проверки", () => {
  const file = `# Исключения

Пояснение для человека.

- app/run-from-github / Вышла новая версия => tests/package/run-from-github.test.ts
`;
  expect(readExceptions(file)).toEqual(["app/run-from-github / Вышла новая версия"]);
});

test("Исключение без способа проверки", () => {
  expect(() => readExceptions("- app/launch / Обычный запуск\n")).toThrow(
    "test-exceptions.md: не понимаю «- app/launch / Обычный запуск»",
  );
});
