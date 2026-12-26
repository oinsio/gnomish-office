import type { Hall } from "./placement.ts";
import { WallSide } from "./walls.ts";

// Requirement: scene/camera / Стена не заслоняет зал
/** Стены, снаружи от которых стоит камера. Они заслонили бы зал, поэтому не рисуются. */
export function findHiddenWalls(camera: { x: number; z: number }, hall: Hall): WallSide[] {
  const isOutside: Record<WallSide, boolean> = {
    near: camera.z > hall.depth / 2,
    far: camera.z < -hall.depth / 2,
    left: camera.x < -hall.width / 2,
    right: camera.x > hall.width / 2,
  };
  return Object.values(WallSide).filter((side) => isOutside[side]);
}
