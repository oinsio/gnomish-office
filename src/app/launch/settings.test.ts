import { expect, test } from "vitest";
import { readPort } from "./settings.ts";

test("Порт не задан", () => {
  expect(readPort(undefined)).toEqual({ port: 4747 });
  expect(readPort("")).toEqual({ port: 4747 });
});

// Scenario: app/launch / Человек задал другой порт
test.each([
  ["1", 1],
  ["4700", 4700],
  ["65535", 65535],
])("Человек задал другой порт: %s", (value, port) => {
  expect(readPort(value)).toEqual({ port });
});

// Scenario: app/launch / Порт задан неверно
test.each(["abc", "0", "65536", "46.5", "-1", "0x10", "1e3"])("Порт задан неверно: %s", (value) => {
  expect(readPort(value)).toEqual({ wrongValue: value });
});
