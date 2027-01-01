import { expect, test } from "vitest";
import type { ModelRecord } from "./inventory.ts";
import { describeChanges } from "./inventory-changes.ts";

const twig = (changes: Partial<ModelRecord> = {}): ModelRecord => ({
  title: "Веточка",
  license: "own",
  origin: { name: "Woodland Kit", license: "CC0-1.0" },
  file: "file",
  descriptions: "descriptions",
  parts: { Stick: "1", Leaf: "2" },
  motions: { Sway: "3" },
  pictures: { "Wood:color": "4" },
  ...changes,
});

const changesOf = (changes: Partial<ModelRecord>) =>
  describeChanges({ twig: twig() }, { twig: twig(changes) });

test("модель осталась той же, хотя описания другие", () => {
  expect(changesOf({ descriptions: "other" })).toEqual(["Модели не изменились"]);
});

// Scenario: models/model-inventory / Изменилась картинка
test("Изменилась картинка: вместе с ней часть и движение", () => {
  const changes = {
    parts: { Stick: "1!", Leaf: "2" },
    motions: { Sway: "3!" },
    pictures: { "Wood:color": "4!" },
  };
  expect(changesOf(changes)).toEqual([
    "twig: изменилась часть Stick",
    "twig: изменилось движение Sway",
    "twig: изменилась картинка Wood:color",
  ]);
});

// Scenario: models/model-inventory / Появилось движение и пропала часть
test("Появилось движение и пропала часть: часть переименована", () => {
  expect(changesOf({ parts: { Twig: "1", Leaf: "2" } })).toEqual([
    "twig: появилась часть Twig",
    "twig: пропала часть Stick",
  ]);
});

// Scenario: models/model-inventory / Появилось движение и пропала часть
test("Появилось движение и пропала часть: изменились две модели", () => {
  const before = { pebble: twig(), twig: twig() };
  const after = { pebble: twig({ motions: {} }), twig: twig({ pictures: {} }) };
  expect(describeChanges(before, after)).toEqual([
    "pebble: пропало движение Sway",
    "twig: пропала картинка Wood:color",
  ]);
});

// Scenario: models/model-inventory / Первая сборка модели
test("Первая сборка модели: о другой модели запись уже была", () => {
  expect(describeChanges({ pebble: twig() }, { twig: twig() })).toEqual(["twig: новая модель"]);
});

// Scenario: models/model-inventory / Изменилась лицензия источника
test("Изменилась лицензия источника: изменилось только название модели", () => {
  expect(changesOf({ title: "Сучок", file: "other" })).toEqual(["twig: изменилось название"]);
});

// Scenario: models/model-inventory / Изменилась лицензия источника
test("Изменилась лицензия источника: изменились лицензия модели и источник", () => {
  const origin = { name: "Forest Kit", license: "CC0-1.0" };
  expect(changesOf({ license: "CC0-1.0", origin })).toEqual([
    "twig: изменилась лицензия",
    "twig: изменился источник",
  ]);
});

test("у источника изменилась только лицензия", () => {
  const origin = { name: "Woodland Kit", license: "own" };
  expect(changesOf({ origin })).toEqual(["twig: изменилась лицензия источника"]);
});

test("кости и материалы в описи не названы, но о другом файле сборка говорит", () => {
  expect(changesOf({ file: "other" })).toEqual([
    "twig: файл стал другим, а части, движения и картинки прежние",
  ]);
});
