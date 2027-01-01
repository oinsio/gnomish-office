import { expect, test } from "vitest";
import { squarePart, turnMotion } from "../../../tests/fixtures/tiny-description.ts";
import { assembleTiny } from "../../../tests/fixtures/tiny-model.ts";
import type { ModelDescription } from "../model-description.ts";
import { describeModel, printInventory } from "./inventory.ts";
import { createModelFiles, readModelData } from "./model-document.ts";

async function recordOf(changes: Partial<ModelDescription> = {}) {
  const files = await createModelFiles();
  const { file } = await assembleTiny(changes);
  const data = readModelData(await files.readBinary(file));
  return describeModel({ title: "Камешек", license: "own" }, data, {
    file: "f",
    descriptions: "d",
  });
}

test("запись называет части, движения и картинки, а источника у своей модели нет", async () => {
  const record = await recordOf();
  expect(Object.keys(record)).not.toContain("origin");
  expect(Object.keys(record.parts)).toEqual(["Stone", "Chip"]);
  expect(Object.keys(record.motions)).toEqual(["Roll", "Spin"]);
  expect(Object.keys(record.pictures)).toEqual(["Stone:color"]);
});

// Scenario: models/model-inventory / Запись о собранной модели
test("Запись о собранной модели: у двух частей одинаковая форма", async () => {
  const { parts } = await recordOf({ parts: () => [squarePart("Stone"), squarePart("Twin")] });
  expect(Object.keys(parts)).toEqual(["Stone", "Twin"]);
  expect(parts.Stone).toBe(parts.Twin);
});

// Scenario: models/model-inventory / Запись о собранной модели
test("Запись о собранной модели: сдвинута одна вершина", async () => {
  const chip = squarePart("Chip", { triangles: [0, 1, 2] });
  const before = await recordOf();
  const moved = squarePart("Stone", { points: [0, 0, 0, 1, 0, 0, 1, 1, 0.001, 0, 1, 0] });
  const after = await recordOf({ parts: () => [moved, chip] });
  expect(after.parts.Stone).not.toBe(before.parts.Stone);
  expect(after).toEqual({
    ...before,
    parts: { Stone: after.parts.Stone, Chip: before.parts.Chip },
  });
});

// Scenario: models/model-inventory / Запись о собранной модели
test("Запись о собранной модели: изменился один ключ времени", async () => {
  const before = await recordOf();
  const after = await recordOf({
    motions: () => [
      turnMotion("Roll", { times: [0, 0.6] }),
      turnMotion("Spin", { times: [0, 0.25] }),
    ],
  });
  expect(after.motions.Roll).not.toBe(before.motions.Roll);
  expect(after).toEqual({
    ...before,
    motions: { Roll: after.motions.Roll, Spin: before.motions.Spin },
  });
});

// Scenario: models/model-inventory / Запись о собранной модели
test("Запись о собранной модели: в модели нет картинок", async () => {
  const changes = { pictures: () => [], materials: [{ name: "Stone" }] };
  expect((await recordOf(changes)).pictures).toEqual({});
});

const sheets = (emissiveFactor: number[]): Partial<ModelDescription> => ({
  pictures: () =>
    [1, 2, 3, 4].map((shade) => ({
      color: new Uint8Array([shade, shade, shade]),
      width: 1,
      height: 1,
      channels: 3,
      quality: 1,
    })),
  materials: [
    {
      name: "Fur",
      pbrMetallicRoughness: {
        baseColorTexture: { index: 0 },
        metallicRoughnessTexture: { index: 2 },
      },
      normalTexture: { index: 1 },
      emissiveTexture: { index: 3 },
      emissiveFactor,
    },
  ],
});

test.each([
  ["приметы окраса не светятся", [0, 0, 0], "Fur:marks"],
  ["свечение светится", [0, 0.5, 0], "Fur:glow"],
])("картинка названа по назначению: %s", async (_case, strength, name) => {
  expect(Object.keys((await recordOf(sheets(strength))).pictures)).toEqual([
    "Fur:color",
    "Fur:normal",
    "Fur:surface",
    name,
  ]);
});

test("модели в описи идут по алфавиту, в каком бы порядке их ни собрали", async () => {
  const record = await recordOf();
  const text = printInventory({ twig: record, pebble: record });
  expect(text).toBe(printInventory({ pebble: record, twig: record }));
  expect(Object.keys(JSON.parse(text).models)).toEqual(["pebble", "twig"]);
});
