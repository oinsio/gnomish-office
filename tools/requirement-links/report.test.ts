import { expect, test } from "vitest";
import { describeProblems, describeSuccess, describeWaiting } from "./report.ts";

const problem = {
  file: "src/launch.ts",
  line: 3,
  message: "Требования «Быстрый запуск» нет в app/launch.",
  advice: "Убери комментарий.",
};

// Scenario: tooling/requirement-links / Две ошибки сразу
test("Две ошибки сразу: каждая со своим местом, а в конце их число", () => {
  const second = { ...problem, file: "src/office.ts", line: 8 };
  expect(describeProblems([problem, second])).toBe(`src/launch.ts:3
  Требования «Быстрый запуск» нет в app/launch.
  Как исправить: Убери комментарий.

src/office.ts:8
  Требования «Быстрый запуск» нет в app/launch.
  Как исправить: Убери комментарий.

Найдено ошибок: 2
`);
});

// Scenario: tooling/requirement-links / Ошибок нет
test.each([
  [{ changes: 0, scenarios: 0, exceptions: 0 }, "0 изменений, 0 сценариев и 0 исключений"],
  [{ changes: 1, scenarios: 21, exceptions: 1 }, "1 изменение, 21 сценарий и 1 исключение"],
  [{ changes: 2, scenarios: 104, exceptions: 11 }, "2 изменения, 104 сценария и 11 исключений"],
])("Ошибок нет: числа согласованы со словами, случай %#", (counts, text) => {
  expect(describeSuccess(counts)).toBe(`Ошибок в связях нет. Проверено: ${text}\n`);
});

// Scenario: tooling/requirement-links / Спецификацию написали раньше кода
test("О ждущих сценариях написано только там, где они есть", () => {
  const changes = [
    { name: "add-bell", waiting: ["app/bell / Гном звонит в колокольчик"] },
    { name: "show-stop-reason", waiting: [] },
  ];
  expect(describeWaiting(changes)).toBe("Ждут своих задач в add-bell: 1 сценарий\n");
});
