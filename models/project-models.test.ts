import { expect, test } from "vitest";
import { readInventory } from "./build/inventory/inventory.ts";
import { modelFolder } from "./build/model-folder.ts";

// Scenario: models/model-build / Модели проекта
test("Модели проекта: в описи ровно десять названных моделей", () => {
  const { inventory } = modelFolder("models");
  expect(Object.keys(readInventory(inventory))).toEqual([
    "blonde",
    "boy",
    "brunette",
    "elder",
    "girl",
    "hairdos",
    "jolly",
    "kitten",
    "sage",
    "wardrobe",
  ]);
});
