import { type Camera, type Object3D, Raycaster, type Vector2 } from "three";

/** Взгляд человека: откуда он смотрит и куда на экране указал. Точка записана от -1 до 1. */
export type Look = { camera: Camera; point: Vector2 };

const isShown = (part: Object3D | null): boolean =>
  part === null || (part.visible && isShown(part.parent));

/** Расстояние до ближайшей видимой части этого предмета на линии взгляда. */
const distanceTo = (thing: Object3D, ray: Raycaster): number =>
  ray.intersectObject(thing).find(({ object }) => isShown(object))?.distance ??
  Number.POSITIVE_INFINITY;

// Requirement: scene/cube-choice / Какой куб выбран
/** Задача куба, который человек видит под указателем. Всё остальное в зале может его заслонить. */
export function pickCube(
  cubes: ReadonlyMap<string, Object3D>,
  obstacles: readonly Object3D[],
  { camera, point }: Look,
): string | undefined {
  const ray = new Raycaster();
  ray.setFromCamera(point, camera);
  let nearest = { taskNumber: "", distance: Number.POSITIVE_INFINITY };
  for (const [taskNumber, cube] of cubes) {
    cube.updateWorldMatrix(true, true);
    const distance = distanceTo(cube, ray);
    if (distance < nearest.distance) nearest = { taskNumber, distance };
  }
  if (nearest.distance === Number.POSITIVE_INFINITY) return undefined;
  // Персонажей и мебель проверять долго, поэтому до них доходит, только когда под указателем есть куб.
  ray.far = nearest.distance;
  const isHidden = obstacles.some((obstacle) => {
    obstacle.updateWorldMatrix(true, true);
    return distanceTo(obstacle, ray) < nearest.distance;
  });
  return isHidden ? undefined : nearest.taskNumber;
}
