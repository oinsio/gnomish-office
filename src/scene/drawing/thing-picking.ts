import { type Camera, type Object3D, Raycaster, type Vector2 } from "three";
import { type HallThing, ThingKind } from "../thing-choice.ts";

/** Взгляд человека: откуда он смотрит и куда на экране указал. Точка записана от -1 до 1. */
export type Look = { camera: Camera; point: Vector2 };

const isShown = (part: Object3D | null): boolean =>
  part === null || (part.visible && isShown(part.parent));

/** Расстояние до ближайшей видимой части этого предмета на линии взгляда. */
const distanceTo = (thing: Object3D, ray: Raycaster): number =>
  ray.intersectObject(thing).find(({ object }) => isShown(object))?.distance ??
  Number.POSITIVE_INFINITY;

/** Ближайший к человеку предмет на линии взгляда. */
function findNearest(things: ReadonlyMap<string, Object3D>, ray: Raycaster) {
  let nearest: { name: string; distance: number } | undefined;
  for (const [name, thing] of things) {
    thing.updateWorldMatrix(true, true);
    const distance = distanceTo(thing, ray);
    if (distance < (nearest?.distance ?? Number.POSITIVE_INFINITY)) nearest = { name, distance };
  }
  return nearest;
}

/** Имя предмета, который человек видит под указателем, если его не заслонило препятствие. */
function pickVisible(
  things: ReadonlyMap<string, Object3D>,
  obstacles: readonly Object3D[],
  { camera, point }: Look,
): string | undefined {
  const ray = new Raycaster();
  ray.setFromCamera(point, camera);
  const nearest = findNearest(things, ray);
  if (!nearest) return undefined;
  // Персонажей и мебель проверять долго, поэтому до них доходит, только когда под указателем есть сам предмет.
  ray.far = nearest.distance;
  const isHidden = obstacles.some((obstacle) => {
    obstacle.updateWorldMatrix(true, true);
    return distanceTo(obstacle, ray) < nearest.distance;
  });
  return isHidden ? undefined : nearest.name;
}

type ThingsInHall = {
  /** Кубы по номерам задач. */
  cubes: ReadonlyMap<string, Object3D>;
  /** Подписи участков по названиям этапов. */
  stationLabels: ReadonlyMap<string, Object3D>;
  /** Персонажи, мебель и стены. Они заслоняют то, что за ними. */
  obstacles: readonly Object3D[];
};

// Requirement: scene/cube-choice / Какой куб выбран
// Requirement: scene/station-choice / Куб важнее подписи
/** Куб или подпись участка, которые человек видит под указателем. */
export function pickThing(
  { cubes, stationLabels, obstacles }: ThingsInHall,
  look: Look,
): HallThing | undefined {
  const cube = pickVisible(cubes, obstacles, look);
  if (cube !== undefined) return { kind: ThingKind.cube, name: cube };
  const stage = pickVisible(stationLabels, [...cubes.values(), ...obstacles], look);
  return stage === undefined ? undefined : { kind: ThingKind.stationLabel, name: stage };
}
