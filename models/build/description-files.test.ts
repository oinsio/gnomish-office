import { expect, test } from "vitest";
import { createModelFolder } from "../../tests/fixtures/model-folder.ts";
import { chooseModels, findModels, readDescription } from "./description-files.ts";

const existing = ["pebble", "twig"];

test("без названий выбраны все модели", () => {
  expect(chooseModels(existing, [])).toEqual(["pebble", "twig"]);
});

// Scenario: models/model-build / Собрана одна модель
test("Собрана одна модель: она названа дважды", () => {
  expect(chooseModels(existing, ["twig", "twig"])).toEqual(["twig"]);
});

// Scenario: models/model-build / Названной модели нет
test("Названной модели нет: рядом названа существующая", () => {
  expect(() => chooseModels(existing, ["pebble", "moss"])).toThrow(
    "Модели moss нет. Есть модели: pebble, twig",
  );
});

// Scenario: models/model-build / Названной модели нет
test("Названной модели нет: имя отличается регистром букв", () => {
  expect(() => chooseModels(existing, ["Pebble"])).toThrow(
    "Модели Pebble нет. Есть модели: pebble, twig",
  );
});

test("описания идут по алфавиту, а остальной код описаниями не считается", () => {
  const { root } = createModelFolder({
    "twig.model.ts": "",
    "pebble.model.ts": "",
    "paint.ts": "",
  });
  expect(findModels(root)).toEqual(["pebble", "twig"]);
});

test("описание с ошибкой в коде называет модель и причину", async () => {
  const { root } = createModelFolder({ "pebble.model.ts": "throw new Error('нет краски');" });
  await expect(readDescription(root, "pebble", "1")).rejects.toThrow(
    "Описание модели pebble не читается: нет краски. Исправь описание модели",
  );
});
