import { Group, Vector3 } from "three";
import type { Passports } from "../catalog/model-set.ts";
import type { ShownCube } from "../movement/crew-hall.ts";
import { placeInPiles, pointOfCube } from "../movement/hall-spots.ts";
import { type CubeSpot, PlaceKind } from "../movement/staging.ts";
import type { FloorPlan } from "../plan/floor-plan.ts";
import { heightOf, topOf } from "./cube-model.ts";
import { createDrawnCubes, type Hands } from "./drawn-cubes.ts";
import type { PropModels } from "./model-files.ts";
import { createSignDrawing } from "./sign-drawing.ts";

/** Сколько кубов в стопке, в которой лежит этот куб. */
function countInPile(shown: readonly ShownCube[], wanted: CubeSpot): number {
  const { pile } = placeInPiles(wanted);
  return shown.filter(
    ({ place }) => place?.kind === PlaceKind.pile && placeInPiles(place).pile === pile,
  ).length;
}

type Shown = { cubes: readonly ShownCube[]; plan: FloorPlan };

/** Рисует кубы задач и знаки над ними. */
export function createTaskDrawing(models: PropModels, passports: Passports) {
  const group = new Group();
  const signs = createSignDrawing(models, passports);
  const cubes = createDrawnCubes(models.taskCube, passports.taskCube);
  const cubeHeight = heightOf(models.taskCube, passports.taskCube);
  /** На какой высоте стоит нижний куб. Стопки и куб гнома, который сидит на полу, стоят на полу. */
  const supports: Partial<Record<PlaceKind, number>> = {
    [PlaceKind.bench]: topOf(models.workbench, passports.workbench),
    [PlaceKind.waiting]: topOf(models.waitingRug, passports.waitingRug),
  };
  group.add(cubes.group, signs.group);

  function placeCube({ taskNumber, sign }: ShownCube, place: CubeSpot, shown: Shown) {
    const { x, z, level } = pointOfCube(place, shown.plan);
    const support = supports[place.kind] ?? 0;
    cubes.move(taskNumber, { x, y: support + level * cubeHeight, z, turn: 0 });
    if (!sign) return signs.remove(taskNumber);
    const count = place.kind === PlaceKind.pile ? countInPile(shown.cubes, place) : 1;
    signs.hang(taskNumber, sign, { top: new Vector3(x, support + count * cubeHeight, z), level });
  }

  function removeCube(taskNumber: string) {
    cubes.remove(taskNumber);
    signs.remove(taskNumber);
  }

  function carryCube(taskNumber: string, hands: Hands | undefined) {
    signs.remove(taskNumber);
    if (hands) cubes.move(taskNumber, hands);
  }

  /** Ставит кубы на места. О кубе, который несут, спрашивает, где он сейчас. */
  function show(shown: Shown, findHands: (taskNumber: string) => Hands | undefined) {
    const numbers = new Set(shown.cubes.map(({ taskNumber }) => taskNumber));
    for (const taskNumber of new Set(cubes.groups().keys()).difference(numbers))
      removeCube(taskNumber);
    for (const cube of shown.cubes) {
      if (cube.place) placeCube(cube, cube.place, shown);
      else carryCube(cube.taskNumber, findHands(cube.taskNumber));
    }
  }

  function remove() {
    for (const taskNumber of cubes.groups().keys()) removeCube(taskNumber);
    group.removeFromParent();
  }
  return {
    group,
    /** Знаки причин. Они заслоняют кубы, но сами кубами не считаются. */
    signs: signs.group,
    cubes: cubes.groups,
    show,
    outline: cubes.outline,
    faceCamera: signs.faceCamera,
    remove,
  };
}
