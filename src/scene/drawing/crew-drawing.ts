import { type Camera, Group } from "three";
import type { Chance } from "../../shared/chance.ts";
import { listChoices } from "../catalog/gnome-costume.ts";
import { createCrew, type ShownCharacter } from "../movement/crew.ts";
import type { Staging } from "../movement/staging.ts";
import type { FloorPlan } from "../plan/floor-plan.ts";
import type { SceneOrder } from "../scene-order.ts";
import { createActor } from "./actor-drawing.ts";
import { createPreparation } from "./character-models.ts";
import type { Hands } from "./drawn-cubes.ts";
import type { SceneModels } from "./model-files.ts";
import { createSupportHeights } from "./support-height.ts";
import { createTaskDrawing } from "./task-drawing.ts";

/** Гном держит куб перед собой на этой высоте. */
const hands = { ahead: 0.55, height: 0.5 };

const handsOf = ({ position: { x, z }, turn }: ShownCharacter): Hands => ({
  x: x + Math.sin(turn) * hands.ahead,
  y: hands.height,
  z: z + Math.cos(turn) * hands.ahead,
  turn,
});

/** После долгого перерыва гномы не должны пробежать всё пропущенное за один кадр. */
const longestFrameSeconds = 0.25;

type CrewLook = Pick<SceneOrder, "passports" | "coatOrder" | "gnomes">;

/** Рисует персонажей всех ролей, каждого своей моделью. */
function createActorsDrawing(models: SceneModels, look: CrewLook, chance: Chance) {
  const { passports } = look;
  const prepare = createPreparation(models, look);
  const heightOf = createSupportHeights(models.props, passports);
  const actors = new Map<number, ReturnType<typeof createActor>>();
  const group = new Group();

  function findActor(character: ShownCharacter) {
    const { id, role } = character;
    const known = actors.get(id);
    if (known) return known;
    const { model, trim } = prepare(character);
    const actor = createActor(model, passports[role], chance, trim);
    actors.set(id, actor);
    group.add(actor.body);
    return actor;
  }

  function show(characters: readonly ShownCharacter[], seconds: number, passed: number) {
    for (const character of characters) {
      findActor(character).show(character, heightOf(character), seconds, passed);
    }
    for (const [id, actor] of actors) {
      if (characters.some((character) => character.id === id)) continue;
      actor.remove();
      actors.delete(id);
    }
  }

  /** Говорит, что всех переставили. Волосы гномов после этого висят спокойно. */
  function rest() {
    for (const actor of actors.values()) actor.rest();
  }

  function remove() {
    for (const actor of actors.values()) actor.remove();
  }
  return { group, show, rest, remove };
}

/** Рисует персонажей и кубы там, где они сейчас. */
export function createCrewDrawing(models: SceneModels, look: CrewLook, chance: Chance) {
  const { passports, coatOrder, gnomes } = look;
  const coats = passports.kitten.coats.map(({ code }) => code);
  const crew = createCrew({
    coats,
    coatOrder,
    appearances: gnomes && listChoices(gnomes, passports),
    chance,
  });
  const tasks = createTaskDrawing(models.props, passports);
  const actors = createActorsDrawing(models, look, chance);
  const group = new Group();
  group.add(tasks.group, actors.group);
  let shownPlan: FloorPlan | undefined;

  /** Показывает всех через столько секунд. Прошло могло больше: об этом говорит `passed`. */
  function draw(seconds: number, passed = seconds) {
    if (!shownPlan) return;
    const characters = crew.characters();
    actors.show(characters, seconds, passed);
    tasks.show({ cubes: crew.cubes(), plan: shownPlan }, (taskNumber) => {
      const carrier = characters.find(({ cube }) => cube === taskNumber);
      return carrier && handsOf(carrier);
    });
  }

  function show(staging: Staging | null, plan: FloorPlan) {
    shownPlan = plan;
    crew.show(staging, plan);
    draw(0);
  }

  /** Ведёт гномов это время и рисует их там, куда они пришли. */
  function advance(passed: number) {
    const seconds = Math.min(passed, longestFrameSeconds);
    crew.advance(seconds);
    draw(seconds, passed);
  }

  function placeAtOnce() {
    crew.placeAtOnce();
    actors.rest();
    draw(0);
  }

  function remove() {
    actors.remove();
    tasks.remove();
    group.removeFromParent();
  }
  return {
    group,
    cubes: tasks.cubes,
    outline: tasks.outline,
    /** Что может заслонить куб: знаки причин и персонажи. */
    obstacles: [tasks.signs, actors.group],
    show,
    advance,
    placeAtOnce,
    /** Есть ли в цехе гномы. Пока они есть, картинка меняется каждый миг. */
    isAlive: crew.isPeopled,
    faceCamera: (camera: Camera) => tasks.faceCamera(camera),
    remove,
  };
}
