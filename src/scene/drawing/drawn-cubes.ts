import { Group, type Object3D } from "three";
import type { ModelPassport } from "../catalog/model-passport.ts";
import { buildCube } from "./cube-model.ts";

/** Точка, в которой гном держит куб, и поворот гнома. */
export type Hands = { x: number; y: number; z: number; turn: number };

/** Кубы, которые сейчас нарисованы в зале. Обведён не больше чем один. */
export function createDrawnCubes(model: Group, passport: ModelPassport) {
  const group = new Group();
  const cubes = new Map<string, ReturnType<typeof buildCube>>();
  let outlined: string | undefined;

  /** Ставит куб в эту точку, а если его ещё нет, строит. */
  function move(taskNumber: string, { x, y, z, turn }: Hands) {
    const cube = cubes.get(taskNumber) ?? buildCube(model, passport, taskNumber);
    cubes.set(taskNumber, cube);
    cube.setOutlined(taskNumber === outlined);
    group.add(cube.group);
    cube.group.position.set(x, y, z);
    cube.group.rotation.y = turn;
  }

  function remove(taskNumber: string) {
    cubes.get(taskNumber)?.remove();
    cubes.delete(taskNumber);
  }

  /** Обводит куб этой задачи и убирает обводку с остальных. */
  function outline(taskNumber: string | undefined) {
    outlined = taskNumber;
    for (const [number, cube] of cubes) cube.setOutlined(number === outlined);
  }

  const groups = (): ReadonlyMap<string, Object3D> =>
    new Map(Array.from(cubes, ([taskNumber, cube]) => [taskNumber, cube.group]));

  return { group, move, remove, outline, groups };
}
