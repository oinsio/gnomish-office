import { Group, Vector3 } from "three";
import type { Passports } from "../catalog/model-set.ts";
import type { ShownCube } from "../movement/crew-hall.ts";
import { pointOfCube } from "../movement/hall-spots.ts";
import { type CubeSpot, PlaceKind } from "../movement/staging.ts";
import { cubesInPile, type FloorPlan } from "../plan/floor-plan.ts";
import { buildCube, heightOf, topOf } from "./cube-model.ts";
import type { PropModels } from "./model-files.ts";
import { createSignDrawing } from "./sign-drawing.ts";

/** Точка, в которой гном держит куб, и поворот гнома. */
export type Hands = { x: number; y: number; z: number; turn: number };

/** Сколько кубов в стопке, в которой лежит этот куб. */
function countInPile(shown: readonly ShownCube[], { index }: CubeSpot): number {
  const pileOf = (one: number) => Math.floor(one / cubesInPile);
  return shown.filter(
    ({ place }) => place?.kind === PlaceKind.pile && pileOf(place.index) === pileOf(index),
  ).length;
}

type Shown = { cubes: readonly ShownCube[]; plan: FloorPlan };

/** Рисует кубы задач и знаки над ними. */
export function createTaskDrawing(models: PropModels, passports: Passports) {
  const group = new Group();
  const signs = createSignDrawing(models, passports);
  const cubes = new Map<string, ReturnType<typeof buildCube>>();
  const cubeHeight = heightOf(models.taskCube, passports.taskCube);
  /** На какой высоте стоит нижний куб. Стопки и куб гнома, который сидит на полу, стоят на полу. */
  const supports: Partial<Record<PlaceKind, number>> = {
    [PlaceKind.bench]: topOf(models.workbench, passports.workbench),
    [PlaceKind.waiting]: topOf(models.waitingRug, passports.waitingRug),
  };
  group.add(signs.group);

  function moveCube(taskNumber: string, { x, y, z, turn }: Hands) {
    const cube =
      cubes.get(taskNumber) ?? buildCube(models.taskCube, passports.taskCube, taskNumber);
    cubes.set(taskNumber, cube);
    group.add(cube.group);
    cube.group.position.set(x, y, z);
    cube.group.rotation.y = turn;
  }

  function placeCube({ taskNumber, sign }: ShownCube, place: CubeSpot, shown: Shown) {
    const { x, z, level } = pointOfCube(place, shown.plan);
    const support = supports[place.kind] ?? 0;
    moveCube(taskNumber, { x, y: support + level * cubeHeight, z, turn: 0 });
    if (!sign) return signs.remove(taskNumber);
    const count = place.kind === PlaceKind.pile ? countInPile(shown.cubes, place) : 1;
    signs.hang(taskNumber, sign, { top: new Vector3(x, support + count * cubeHeight, z), level });
  }

  function removeCube(taskNumber: string) {
    cubes.get(taskNumber)?.remove();
    cubes.delete(taskNumber);
    signs.remove(taskNumber);
  }

  function carryCube(taskNumber: string, hands: Hands | undefined) {
    signs.remove(taskNumber);
    if (hands) moveCube(taskNumber, hands);
  }

  /** Ставит кубы на места. О кубе, который несут, спрашивает, где он сейчас. */
  function show(shown: Shown, findHands: (taskNumber: string) => Hands | undefined) {
    const numbers = new Set(shown.cubes.map(({ taskNumber }) => taskNumber));
    for (const taskNumber of new Set(cubes.keys()).difference(numbers)) removeCube(taskNumber);
    for (const cube of shown.cubes) {
      if (cube.place) placeCube(cube, cube.place, shown);
      else carryCube(cube.taskNumber, findHands(cube.taskNumber));
    }
  }

  function remove() {
    for (const taskNumber of cubes.keys()) removeCube(taskNumber);
    group.removeFromParent();
  }
  return { group, show, faceCamera: signs.faceCamera, remove };
}
