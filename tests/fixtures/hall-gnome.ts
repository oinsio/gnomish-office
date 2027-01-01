import { type Object3D, Vector3 } from "three";
import { buildModelSet } from "../../src/scene/catalog/model-set.ts";
import { setFolders } from "../../src/scene/catalog/repository-sets.ts";
import { createActor } from "../../src/scene/drawing/actor-drawing.ts";
import { createPreparation } from "../../src/scene/drawing/character-models.ts";
import type { SceneModels } from "../../src/scene/drawing/model-files.ts";
import { nameInFile } from "../../src/scene/drawing/part-names.ts";
import type { ShownCharacter } from "../../src/scene/movement/crew.ts";
import type { Trait } from "../../src/scene/roles.ts";
import type { Role } from "../../src/workshop/staff.ts";
import { openBuilt } from "./built-models.ts";

/** Набор репозитория с этим кодом. */
export function setNamed(code: string) {
  const folder = setFolders.find(({ name }) => name === code);
  if (!folder) throw new Error(`В репозитории нет набора ${code}`);
  return buildModelSet(folder);
}

/** Модели гномов набора «Гномы и котята». */
export const gnomeNames = ["boy", "girl", "blonde", "brunette", "elder", "sage", "jolly"];

/** Готовые модели гномов и их вещей, как их получает сцена. Предметов и котят здесь нет. */
export async function openGnomeModels(): Promise<SceneModels> {
  const gnomes = await Promise.all(
    gnomeNames.map(async (name) => [name, await openBuilt(name)] as const),
  );
  const shelves = await Promise.all(["wardrobe", "hairdos"].map(openBuilt));
  return {
    props: {} as SceneModels["props"],
    actors: {},
    gnomes: Object.fromEntries(gnomes),
    shelves: shelves.map(({ scene }) => scene),
    kittens: {},
  };
}

/** Облик, в котором тест называет только важное для него. */
export const appearanceOf = (model: string, values: Partial<Record<Trait, string>> = {}) => ({
  model,
  values: {
    hairdo: ["girl", "blonde", "brunette"].includes(model) ? "bun" : "crop",
    goggles: "off",
    glass: "clear",
    iris: "teal",
    shirt: "linen",
    apron: "medal",
    back: "off",
    gloves: "strap",
    boots: "brass",
    ...values,
  },
});

/** Что показать в следующем кадре. Без перемен гном стоит, где стоял. */
type Change = Partial<Pick<ShownCharacter, "appearance" | "position" | "turn" | "action">>;

/** Гном в зале, одетый и причёсанный настоящим кодом сцены. */
export function showGnome(
  models: SceneModels,
  appearance: ReturnType<typeof appearanceOf>,
  { role = "worker", motion }: { role?: Exclude<Role, "kitten">; motion?: string } = {},
) {
  const { passports, gnomes } = setNamed("gnomes");
  let character: ShownCharacter = {
    id: 1,
    role,
    coat: undefined,
    appearance,
    position: { x: 0, z: 0 },
    turn: 0,
    action: "stand",
    cube: undefined,
    support: undefined,
  };
  const passport = {
    ...passports[role],
    ...(motion !== undefined && { motions: { stand: [{ motion }] } }),
  };
  const { model, trim } = createPreparation(models, { passports, gnomes })(character);
  const { body, show, rest, remove } = createActor(model, passport, () => 0, trim);

  function next(change: Change, seconds = 1 / 60, passed = seconds) {
    character = { ...character, ...change };
    show(character, 0, seconds, passed);
    body.updateMatrixWorld(true);
  }
  next({});

  /** Показывает столько секунд кадрами по 1/60 секунды или другими. */
  function live(seconds: number, frame = 1 / 60, change: (at: number) => Change = () => ({})) {
    const frames = Math.round(seconds / frame);
    for (let index = 1; index <= frames; index += 1) next(change(index * frame), frame);
  }

  const partNamed = (name: string) => {
    let found: Object3D | undefined;
    body.traverse((part) => {
      if (nameInFile(part) === name) found = part;
    });
    return found;
  };
  /** Названия видимых частей, которые начинаются с этих букв. */
  function visibleParts(...starts: string[]) {
    const names: string[] = [];
    body.traverseVisible((part) => {
      const name = nameInFile(part);
      if (starts.some((start) => name.startsWith(start))) names.push(name);
    });
    return names.sort();
  }
  const placeOf = (name: string) => {
    const part = partNamed(name);
    if (!part) throw new Error(`У гнома нет ${name}`);
    return part.getWorldPosition(new Vector3());
  };
  return { body, next, live, rest, remove, partNamed, visibleParts, placeOf };
}
export type HallGnome = ReturnType<typeof showGnome>;
