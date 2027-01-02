// @vitest-environment jsdom
import { Mesh } from "three";
import { expect, test } from "vitest";
import { addressOf } from "../../../tests/fixtures/built-models.ts";
import { setNamed } from "../../../tests/fixtures/hall-gnome.ts";
import { loadModels } from "./model-files.ts";

const { passports } = setNamed("gnomes");
const kitten = { file: addressOf("kitten"), license: "own" as const };

/** Набор, в котором каждый предмет и котёнок показаны этой моделью, а гномов в нём нет. */
const withKittenFrom = (file: string) => ({
  gnomes: undefined,
  passports: {
    ...Object.fromEntries(Object.keys(passports).map((role) => [role, { ...kitten, motions: {} }])),
    kitten: { ...passports.kitten, coats: [{ code: "ginger", ...kitten, file }] },
  } as typeof passports,
});

// Requirement: scene/model-sets / Модель набора является файлом
test("Загрузка открывает сжатую готовую модель котёнка", async () => {
  const { kittens } = await loadModels(withKittenFrom(kitten.file));
  const { scene, animations } = kittens.ginger ?? {};
  const meshes: Mesh[] = [];
  scene?.traverse((part) => part instanceof Mesh && meshes.push(part));
  expect(meshes.length).toBeGreaterThan(0);
  expect(animations?.map(({ name }) => name)).toEqual(expect.arrayContaining(["idle", "walk"]));
});

// Scenario: scene/gnome-appearance / Файл гардероба не пришёл
test("Один из файлов испорчен: загрузка отказывает целиком", async () => {
  await expect(loadModels(withKittenFrom("data:,broken"))).rejects.toThrow();
});
