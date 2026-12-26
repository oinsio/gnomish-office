import { type Camera, Group } from "three";
import type { Chance } from "../../shared/chance.ts";
import type { Passports } from "../catalog/model-set.ts";
import { createCrew, type ShownGnome } from "../movement/crew.ts";
import type { Staging } from "../movement/staging.ts";
import type { FloorPlan } from "../plan/floor-plan.ts";
import { createActor } from "./actor-drawing.ts";
import type { SceneModels } from "./model-files.ts";
import { createTaskDrawing, type Hands } from "./task-drawing.ts";

/** Гном держит куб перед собой на этой высоте. */
const hands = { ahead: 0.55, height: 0.5 };

const handsOf = ({ position: { x, z }, turn }: ShownGnome): Hands => ({
  x: x + Math.sin(turn) * hands.ahead,
  y: hands.height,
  z: z + Math.cos(turn) * hands.ahead,
  turn,
});

/** Рисует гномов и кубы там, где они сейчас. */
export function createCrewDrawing(
  { props, worker }: SceneModels,
  passports: Passports,
  chance: Chance,
) {
  const crew = createCrew();
  const tasks = createTaskDrawing(props, passports);
  const actors = new Map<number, ReturnType<typeof createActor>>();
  const group = new Group();
  group.add(tasks.group);
  let shownPlan: FloorPlan | undefined;

  function findActor(id: number) {
    const known = actors.get(id);
    if (known) return known;
    const actor = createActor(worker, passports.worker, chance);
    actors.set(id, actor);
    group.add(actor.body);
    return actor;
  }

  function draw(seconds: number) {
    if (!shownPlan) return;
    const gnomes = crew.gnomes();
    for (const gnome of gnomes) findActor(gnome.id).show(gnome, seconds);
    for (const [id, actor] of actors) {
      if (gnomes.some((gnome) => gnome.id === id)) continue;
      actor.remove();
      actors.delete(id);
    }
    tasks.show({ cubes: crew.cubes(), plan: shownPlan }, (taskNumber) => {
      const carrier = gnomes.find(({ cube }) => cube === taskNumber);
      return carrier && handsOf(carrier);
    });
  }

  function show(staging: Staging | null, plan: FloorPlan) {
    shownPlan = plan;
    crew.show(staging, plan);
    draw(0);
  }

  /** Ведёт гномов это время и рисует их там, куда они пришли. */
  function advance(seconds: number) {
    crew.advance(seconds);
    draw(seconds);
  }

  function placeAtOnce() {
    crew.placeAtOnce();
    draw(0);
  }

  function remove() {
    for (const actor of actors.values()) actor.remove();
    tasks.remove();
    group.removeFromParent();
  }
  return {
    group,
    show,
    advance,
    placeAtOnce,
    /** Есть ли в цехе гномы. Пока они есть, картинка меняется каждый миг. */
    isAlive: crew.isPeopled,
    faceCamera: (camera: Camera) => tasks.faceCamera(camera),
    remove,
  };
}
