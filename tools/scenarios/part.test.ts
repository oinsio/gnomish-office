import fc from "fast-check";
import { expect, test } from "vitest";
import { readPart, takePart } from "./part.ts";

const count = fc.integer({ min: 1, max: 50 });

/** Все части списка по порядку. */
const splitInto = (total: number, all: string[]) =>
  Array.from({ length: total }, (_, index) => takePart(all, { number: index + 1, total }));

// Scenario: tooling/check-layers / Сценарии разделены на части
test("Сценарии разделены на части: вместе они дают весь список без повторов", () => {
  const splitAll = fc.property(fc.uniqueArray(fc.string()), count, (all, total) => {
    expect(splitInto(total, all).flat().sort()).toEqual([...all].sort());
  });
  fc.assert(splitAll);
});

// Scenario: tooling/check-layers / Сценарии разделены на части
test("Сценарии разделены на части: они отличаются не больше чем на один сценарий", () => {
  const splitEvenly = fc.property(fc.array(fc.string()), count, (all, total) => {
    const sizes = splitInto(total, all).map(({ length }) => length);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });
  fc.assert(splitEvenly);
});

// Scenario: tooling/check-layers / Сценарии разделены на части
test("Сценарии разделены на части: соседние сценарии попадают в разные части", () => {
  const all = ["первый", "второй", "третий", "четвёртый", "пятый"];
  expect(takePart(all, { number: 1, total: 4 })).toEqual(["первый", "пятый"]);
});

// Scenario: tooling/check-layers / Сценарии разделены на части
test("Сценарии разделены на части: сценариев меньше, чем частей, и лишняя часть пуста", () => {
  expect(takePart(["первый", "второй"], { number: 3, total: 4 })).toEqual([]);
});

// Scenario: tooling/check-layers / Такой части нет
test.each([
  ["1/4", { number: 1, total: 4 }],
  ["4/4", { number: 4, total: 4 }],
  ["12/12", { number: 12, total: 12 }],
])("Такой части нет: а часть %s есть", (text, expected) => {
  expect(readPart(text)).toEqual(expected);
});

test("Часть не названа: сценарии не делятся", () => {
  expect(readPart(undefined)).toBeUndefined();
});

// Scenario: tooling/check-layers / Такой части нет
test.each(["5/4", "0/4", "два", "", "2/4/4", "1/0", "-1/4", "1.5/4"])(
  "Такой части нет: «%s»",
  (text) => {
    expect(() => readPart(text)).toThrow(
      new Error(`Не понимаю часть ${text}. Напиши номер и число частей, например 2/4`),
    );
  },
);
