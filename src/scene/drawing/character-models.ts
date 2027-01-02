import type { Object3D } from "three";
import { Role } from "../../workshop/staff.ts";
import type { Coat } from "../catalog/model-passport.ts";
import type { ShownCharacter } from "../movement/crew.ts";
import type { SceneOrder } from "../scene-order.ts";
import type { Trimming } from "./actor-drawing.ts";
import { enclose } from "./body-sphere.ts";
import { dressGnome, readShelves } from "./gnome-dress.ts";
import { findPaintedKitten } from "./kitten-paint.ts";
import type { ActorModel, SceneModels } from "./model-files.ts";
import { createTailFan } from "./tail-fan.ts";

/** Модель персонажа и то, чем её дополнить. */
type Prepared = { model: ActorModel; trim?: (body: Object3D) => Trimming | undefined };

/** Готовит модель каждому, кто приходит в зал: гнома одевает, котёнка красит. */
export function createPreparation(
  models: SceneModels,
  { passports, gnomes: crew }: Pick<SceneOrder, "passports" | "gnomes">,
) {
  const shelves = readShelves(models.shelves);
  const { coats, painting } = passports.kitten;

  function prepareKitten(coat: Coat | undefined): Prepared {
    const model = models.kittens[coat?.code ?? ""];
    if (!coat || !model) throw new Error(`В наборе нет котёнка окраса «${coat?.code}»`);
    if (!coat.paint || !painting) return { model };
    const scene = findPaintedKitten(model.scene, coat, painting);
    return {
      model: { ...model, scene },
      trim(body) {
        enclose(body);
        const fanTail = createTailFan(body, painting);
        const nothing = () => undefined;
        return { dress: nothing, follow: () => fanTail?.(), rest: nothing, remove: nothing };
      },
    };
  }

  function prepareGnome({ role, appearance }: ShownCharacter): Prepared {
    const model = appearance && models.gnomes[appearance.model];
    if (!model || !crew) {
      const own = role === Role.kitten ? undefined : models.actors[role];
      if (!own) throw new Error(`В наборе нет модели роли ${role}`);
      return { model: own };
    }
    return {
      model,
      trim(body) {
        const clothes = dressGnome(body, shelves, crew);
        return {
          dress(character) {
            if (character.appearance) clothes.wear(character.appearance);
          },
          follow(motion, passed) {
            clothes.suit(motion);
            clothes.move(passed);
          },
          rest: clothes.rest,
          remove: clothes.remove,
        };
      },
    };
  }

  return (character: ShownCharacter): Prepared =>
    character.role === Role.kitten
      ? prepareKitten(coats.find(({ code }) => code === character.coat))
      : prepareGnome(character);
}
