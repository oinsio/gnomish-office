import { expect, test } from "vitest";
import { readPushed } from "./pushed-refs.ts";

const nothing = "0".repeat(40);

// Scenario: tooling/check-layers / Отправлена другая ветка
test("Отправлена другая ветка: Git назвал две ветки, и одна из них новая", () => {
  const input =
    "refs/heads/change 1a2b refs/heads/change 3c4d\n" +
    `refs/heads/other 5e6f refs/heads/other ${nothing}\n`;
  expect(readPushed(input)).toEqual([
    { commit: "1a2b", previous: "3c4d" },
    { commit: "5e6f", previous: undefined },
  ]);
});

// Scenario: tooling/check-layers / Ветка удалена из общего хранилища
test("Ветка удалена из общего хранилища: проверять в ней нечего", () => {
  expect(readPushed(`(delete) ${nothing} refs/heads/change 3c4d\n`)).toEqual([]);
});

// Scenario: tooling/check-layers / Отправлена другая ветка
test("Отправлена другая ветка: коммит назван словами с пробелами", () => {
  expect(readPushed(":/Добавить звонок 1a2b refs/heads/change 3c4d\n")).toEqual([
    { commit: "1a2b", previous: "3c4d" },
  ]);
});

// Scenario: tooling/check-layers / Ветка удалена из общего хранилища
test("Ветка удалена из общего хранилища: коммит с нулями по краям удалением не считается", () => {
  expect(readPushed("refs/heads/change 01a0 refs/heads/change 0b20\n")).toEqual([
    { commit: "01a0", previous: "0b20" },
  ]);
});

test("Непонятная строка от Git не считается отправкой без правок", () => {
  expect(() => readPushed("refs/heads/change 1a2b\n")).toThrow(
    new Error("Не понимаю, что отправляет Git: refs/heads/change 1a2b"),
  );
});
