import { expect, test } from "vitest";
import { factory, workHome } from "../../../tests/fixtures/factory-lists.ts";
import { toFactoryChoices } from "./factory-options.ts";

const texts = (factories: Parameters<typeof toFactoryChoices>[0]) =>
  toFactoryChoices(factories).map(({ text }) => text);

// Scenario: ui/factory-choice / Несколько проектов
test("Несколько проектов", () => {
  expect(texts([factory("weather"), factory("bakery"), factory("gnomish-factory")])).toEqual([
    "bakery",
    "gnomish-factory",
    "weather",
  ]);
});

// Scenario: ui/factory-choice / Две фабрики одного проекта в списке
test("Две фабрики одного проекта в списке", () => {
  expect(texts([factory("bakery", "second"), factory("bakery")])).toEqual([
    "bakery",
    "bakery · second",
  ]);
});

// Scenario: ui/factory-choice / Одинаковые фабрики в разных папках
test("Одинаковые фабрики в разных папках", () => {
  const factories = [factory("bakery", "default", workHome), factory("bakery"), factory("weather")];
  expect(texts(factories)).toEqual([
    "bakery · /Users/anna/.gnomish",
    "bakery · /Volumes/work/gnomish",
    "weather",
  ]);
});

test("У каждой фабрики свой знак отличия", () => {
  const factories = [factory("a", "b"), factory("a", "b", workHome), factory("a", "c")];
  expect(new Set(toFactoryChoices(factories).map(({ id }) => id)).size).toBe(3);
});
