import type { Group } from "three";
import { beforeAll, describe, expect, test } from "vitest";
import {
  givePicture,
  openBuilt,
  pictureOf,
  useFakeCanvas,
} from "../../../tests/fixtures/built-models.ts";
import { setNamed } from "../../../tests/fixtures/hall-gnome.ts";
import type { ShownCharacter } from "../movement/crew.ts";
import { createPreparation } from "./character-models.ts";
import type { ActorModel, SceneModels } from "./model-files.ts";

let cat: ActorModel;

beforeAll(async () => {
  useFakeCanvas();
  cat = await openBuilt("kitten");
  const grey = pictureOf({ width: 4, height: 3 }, () => [90, 90, 90]);
  givePicture(cat.scene, "Pelt", { map: grey, emissiveMap: grey });
  givePicture(cat.scene, "Eye", { map: grey });
});

const kittenOf = (coat: string): ShownCharacter => ({
  id: 1,
  role: "kitten",
  coat,
  appearance: undefined,
  position: { x: 0, z: 0 },
  turn: 0,
  action: "stand",
  cube: undefined,
  support: undefined,
});

/** Готовит котёнка этого окраса. Все окрасы набора показаны одной моделью. */
function prepareKitten(set: string, coat: string) {
  const { passports, gnomes } = setNamed(set);
  const kittens = Object.fromEntries(passports.kitten.coats.map(({ code }) => [code, cat]));
  const models: SceneModels = {
    props: {} as SceneModels["props"],
    actors: {},
    gnomes: {},
    shelves: [],
    kittens,
  };
  return createPreparation(models, { passports, gnomes })(kittenOf(coat));
}

const isTailShown = (body: Group) => body.getObjectByName("Kitten_Curl")?.visible;

describe("Модель для котёнка", () => {
  // Requirement: scene/model-sets / Окрас задан файлом или краской
  test("Окрас задан файлом: модель из файла показана без изменений", () => {
    const { model, trim } = prepareKitten("blocks", "ginger");
    expect(model).toBe(cat);
    expect(trim).toBeUndefined();
  });

  // Requirement: scene/kitten-coats / Кёрл
  test.each([
    ["curl", true],
    ["ginger", false],
  ])("Окрас задан краской: у котёнка %s хвост кёрла виден: %s", (coat, isShown) => {
    const { model } = prepareKitten("gnomes", coat);
    expect(model.scene).not.toBe(cat.scene);
    expect(model.animations).toBe(cat.animations);
    expect(isTailShown(model.scene)).toBe(isShown);
  });

  // Requirement: scene/model-sets / Окрасы котёнка в паспорте
  test("Такого окраса в наборе нет", () => {
    expect(() => prepareKitten("gnomes", "plaid")).toThrow("нет котёнка окраса");
  });
});
