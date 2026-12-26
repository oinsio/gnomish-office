import type { PropRole } from "../roles.ts";
import type { Area, Hall, Placement } from "./placement.ts";
import { doorWidth, wallInside } from "./walls.ts";

/**
 * Сколько пола занимает предмет, пока он не повёрнут. Размеры взяты с запасом от моделей обоих
 * наборов. По предмету, которого здесь нет, можно пройти, или он висит на стене.
 */
const footprints: Partial<Record<PropRole, Pick<Area, "width" | "depth">>> = {
  workbench: { width: 1.7, depth: 1.58 },
  sofa: { width: 3, depth: 1.6 },
  armchair: { width: 1.8, depth: 1.6 },
  catBed: { width: 1.66, depth: 1.66 },
  arbiterSeat: { width: 1.5, depth: 1.34 },
};

/** Пол под предметом. Предметы повёрнуты только на четверти оборота. */
function floorUnder({ role, x, z, turn }: Placement): Area[] {
  const size = footprints[role];
  if (!size) return [];
  const isSideways = Math.abs(Math.sin(turn)) > Math.abs(Math.cos(turn));
  return [
    isSideways
      ? { x, z, width: size.depth, depth: size.width }
      : { x, z, width: size.width, depth: size.depth },
  ];
}

/** Стены зала. В левой оставлен проём двери. */
function wallsOf({ width, depth }: Hall, door: Placement): Area[] {
  const thickness = 2 * wallInside;
  const farPart = door.z - doorWidth / 2 + depth / 2;
  const nearPart = depth / 2 - door.z - doorWidth / 2;
  const leftWall = { x: -width / 2, width: thickness };
  return [
    { x: 0, z: -depth / 2, width: width + thickness, depth: thickness },
    { x: 0, z: depth / 2, width: width + thickness, depth: thickness },
    { x: width / 2, z: 0, width: thickness, depth },
    { ...leftWall, z: (farPart - depth) / 2, depth: farPart },
    { ...leftWall, z: (depth - nearPart) / 2, depth: nearPart },
  ];
}

// Requirement: scene/floor-plan / Проходы к местам
/** Весь пол, по которому нельзя пройти: под мебелью и под стенами. */
export const findOccupiedFloor = (hall: Hall, furniture: readonly Placement[], door: Placement) => [
  ...furniture.flatMap(floorUnder),
  ...wallsOf(hall, door),
];
