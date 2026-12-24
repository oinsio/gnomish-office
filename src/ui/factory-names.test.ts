import { expect, test } from "vitest";
import { factory, workHome } from "../../tests/fixtures/factory-lists.ts";
import { nameFactories } from "./factory-names.ts";

const texts = (factories: Parameters<typeof nameFactories>[0]) =>
  nameFactories(factories).map(({ name }) => name);

// Scenario: ui/factory-choice / Одинаковые фабрики в разных папках
test("Одинаковые фабрики в разных папках: у остальных пути нет", () => {
  const factories = [factory("bakery", "default", workHome), factory("bakery"), factory("weather")];
  expect(texts(factories)).toEqual([
    "bakery · /Users/anna/.gnomish",
    "bakery · /Volumes/work/gnomish",
    "weather",
  ]);
});

test("У каждой фабрики свой знак отличия", () => {
  const factories = [factory("a", "b"), factory("a", "b", workHome), factory("a", "c")];
  expect(new Set(nameFactories(factories).map(({ id }) => id)).size).toBe(3);
});
