import type { Point } from "../../plan/floor-plan.ts";
import { searchCells } from "./cell-search.ts";
import {
  bodyRadius,
  cellAt,
  cellsNear,
  centerOf,
  divideFloor,
  type WalkedPlan,
} from "./floor-cells.ts";

/** Круг, в который нельзя заходить, потому что там стоит другой гном. */
export type Circle = Point & { radius: number };

export const distanceBetween = (first: Point, second: Point) =>
  Math.hypot(first.x - second.x, first.z - second.z);

/** Точка отрезка, до которой пройдена эта доля пути: ноль в начале, единица в конце. */
export const pointBetween = (from: Point, to: Point, share: number): Point => ({
  x: from.x + (to.x - from.x) * share,
  z: from.z + (to.z - from.z) * share,
});

export function lengthOf(from: Point, path: readonly Point[]): number {
  const starts = [from, ...path];
  return path.reduce((sum, to, index) => sum + distanceBetween(starts[index] ?? to, to), 0);
}

/** Через сколько метров проверяется, свободен ли прямой отрезок. */
const lookStep = 0.1;
/**
 * Ближе этого к предмету гном не идёт. Самый узкий проход шириной 0,8 метра, и с таким запасом в нём
 * всегда остаётся хотя бы один ряд клеток.
 */
const walkingRadius = 0.29;
/** На сколько метров вокруг искать свободную клетку, если сама точка стоит вплотную к предмету. */
const searchRadius = 1;

const isInCircle = (point: Point, circles: readonly Circle[]) =>
  circles.some((circle) => distanceBetween(point, circle) < circle.radius);

/** Гном, который уже стоит внутри круга, может из него выйти, но не подойти ближе. */
const shrinkTo = (from: Point, circles: readonly Circle[]): Circle[] =>
  circles.map((circle) => ({
    ...circle,
    radius: Math.min(circle.radius, distanceBetween(from, circle)),
  }));

export type Floor = ReturnType<typeof createFloor>;

// Requirement: scene/walking / Путь по свободному полу
/** Пол зала, по которому ходят гномы. */
export function createFloor(plan: WalkedPlan) {
  const cells = divideFloor(plan);
  const isFree = (cell: number) => (cells.clearance[cell] ?? 0) >= walkingRadius;

  const cellsAround = (point: Point, radius: number) =>
    cellsNear(cells, { ...point, width: 0, depth: 0 }, radius);

  /** Ближайшая к точке клетка, в которую можно зайти. */
  function nearestOpen(point: Point, isOpen: (cell: number) => boolean): number | undefined {
    const own = cellAt(cells, point);
    if (isOpen(own)) return own;
    const around = cellsAround(point, searchRadius).filter(isOpen);
    const distanceOf = (cell: number) => distanceBetween(centerOf(cells, cell), point);
    return around.toSorted((first, second) => distanceOf(first) - distanceOf(second))[0];
  }

  /** Можно ли пройти от точки до точки по прямой. Сами точки не проверяются. */
  function isStraightWay(from: Point, to: Point, circles: readonly Circle[] = []): boolean {
    const steps = Math.ceil(distanceBetween(from, to) / lookStep);
    return Array.from({ length: Math.max(steps - 1, 0) }, (_, index) => (index + 1) / steps).every(
      (share) => {
        const point = pointBetween(from, to, share);
        return isFree(cellAt(cells, point)) && !isInCircle(point, circles);
      },
    );
  }

  /** Убирает лишние повороты: из каждой точки путь идёт к самой дальней, до которой можно дойти прямо. */
  function straighten(from: Point, points: readonly Point[], circles: readonly Circle[]): Point[] {
    const path: Point[] = [];
    let at = from;
    let index = 0;
    while (index < points.length) {
      const here = at;
      const far = points.findLastIndex((point) => isStraightWay(here, point, circles));
      index = Math.max(far, index);
      at = points[index] ?? at;
      path.push(at);
      index += 1;
    }
    return path;
  }

  /** Кратчайший путь по свободному полу в обход кругов. Если пути нет, возвращает `undefined`. */
  function findPath(from: Point, to: Point, around: readonly Circle[] = []): Point[] | undefined {
    const goal = { x: to.x, z: to.z };
    if (distanceBetween(from, goal) === 0) return [];
    const circles = shrinkTo(from, around);
    if (isInCircle(goal, circles)) return undefined;
    if (isStraightWay(from, goal, circles)) return [goal];
    const closed = new Set(circles.flatMap((circle) => cellsAround(circle, circle.radius)));
    const isOpen = (cell: number) => isFree(cell) && !closed.has(cell);
    const start = nearestOpen(from, isOpen);
    const finish = nearestOpen(goal, isOpen);
    if (start === undefined || finish === undefined) return undefined;
    const road = searchCells(cells, isOpen, { from: start, to: finish });
    return road && straighten(from, [...road.map((cell) => centerOf(cells, cell)), goal], circles);
  }
  /** Можно ли здесь стоять, не прижимаясь к предмету. */
  const isRoomyAt = (point: Point) => (cells.clearance[cellAt(cells, point)] ?? 0) >= bodyRadius;
  return { findPath, isRoomyAt };
}
