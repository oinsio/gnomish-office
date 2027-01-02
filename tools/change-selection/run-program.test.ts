import { expect, test } from "vitest";
import { askProgram } from "./run-program.ts";

// Scenario: tooling/check-layers / Отбору что-то помешало
test("Отбору что-то помешало: программа молчит дольше предела", () => {
  const message = "программа sleep не ответила за 0.1 с";
  expect(() => askProgram("sleep", ["60"], { limitMs: 100 })).toThrow(new Error(message));
});

// Scenario: tooling/check-layers / Отбору что-то помешало
test.each([
  ["программы нет", "no-such-git", ["diff"], "программа no-such-git не найдена"],
  ["программа сообщила об ошибке", "sh", ["-c", "echo беда >&2; exit 3"], "sh -c: беда"],
  ["программа отказала молча", "sh", ["-c", "exit 3"], "sh -c: код завершения 3"],
])("Отбору что-то помешало: %s", (_case, program, words, message) => {
  expect(() => askProgram(program, words)).toThrow(new Error(message));
});

test("Программа получает то, что ей передали на вход", () => {
  expect(askProgram("cat", [], { input: "вопрос" })).toBe("вопрос");
});

test("Ответ программы возвращается целиком", () => {
  expect(askProgram("sh", ["-c", "echo ответ"])).toBe("ответ\n");
});
