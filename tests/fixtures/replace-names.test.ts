import { expect, test } from "vitest";
import { createScenarioNames } from "../acceptance/scenario-names.ts";
import { replaceNames } from "./replace-names.ts";

test.each([
  ["порт содержит цифры следующего имени", "54700", "http://127.0.0.1:54700 и 61000"],
  ["порт совпал со следующим именем", "4700", "http://127.0.0.1:4700 и 61000"],
  ["обычный порт", "50123", "http://127.0.0.1:50123 и 61000"],
])("Подставленное значение больше не меняется: %s", (_case, port, expected) => {
  const actual = new Map([
    ["4747", port],
    ["4700", "61000"],
  ]);
  expect(replaceNames("http://127.0.0.1:4747 и 4700", actual)).toBe(expected);
});

test("Заменяется каждое упоминание имени", () => {
  expect(replaceNames("4747, 4747", new Map([["4747", "50123"]]))).toBe("50123, 50123");
});

test("Точка в адресе означает только точку", () => {
  const actual = new Map([["192.168.1.5", "10.0.0.7"]]);
  expect(replaceNames("192.168.1.5 и 192x168x1x5", actual)).toBe("10.0.0.7 и 192x168x1x5");
});

test("Цифры порта в имени временной папки остаются на месте", async () => {
  const names = await createScenarioNames((text) => text.replace("/Users/anna", "/tmp/a4747b"));
  expect(names.real("/Users/anna на порту 4747")).toBe(`/tmp/a4747b на порту ${names.port()}`);
});
