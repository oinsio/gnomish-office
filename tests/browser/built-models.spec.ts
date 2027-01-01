import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { InventoryProblem, readInventory } from "../../models/build/inventory/inventory.ts";
import { openModel } from "../fixtures/opened-model.ts";

const inventory = readInventory(join("models", "built", "inventory.json"));
if (inventory === InventoryProblem.missing || inventory === InventoryProblem.unreadable) {
  throw new Error("Опись моделей проекта не читается");
}

const sorted = (names: string[]) => names.toSorted();

for (const [model, { parts, motions }] of Object.entries(inventory)) {
  // Scenario: models/lossless-packing / Сцена открывает готовую модель
  test(`Сцена открывает готовую модель: ${model}`, async ({ page }) => {
    const opened = await openModel(page, join("models", "built", `${model}.glb`));
    expect(sorted(opened.parts)).toEqual(sorted(Object.keys(parts)));
    expect(sorted(opened.motions)).toEqual(sorted(Object.keys(motions)));
  });
}
