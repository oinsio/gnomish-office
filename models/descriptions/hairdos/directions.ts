import { clamp } from "../../build/geometry/numbers.ts";
import { add, dot, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { NECK } from "../gnomes/knots.ts";

const { acos, max, sin } = Math;

/** На этой высоте голова шире всего, и ниже пряди уже висят. */
export const BROAD = NECK + 0.35;

/**
 * Складывает смещения, начиная с последнего. Порядок важен, потому что от него зависит последний знак
 * суммы, а с ним и готовая модель.
 */
export const addAll = (...offsets: [Vector, ...Vector[]]): Vector =>
  offsets.reduceRight((sum, offset) => add(offset, sum));

/** Угол между двумя направлениями. */
export const angleBetween = (from: Vector, to: Vector): number => acos(clamp(dot(from, to), -1, 1));

/** Направление между двумя другими. Оно идёт по дуге, а не по прямой. */
export function alongArc(from: Vector, to: Vector, share: number): Vector {
  const angle = angleBetween(from, to);
  const size = sin(angle) || 1;
  return add(scale(from, sin((1 - share) * angle) / size), scale(to, sin(share * angle) / size));
}

/** Плавный путь через несколько направлений: он тянется к средним, но не ломается на них. */
export function bendThrough(directions: [Vector, ...Vector[]], share: number): Vector {
  const [first, ...rest] = directions;
  let previous = first;
  const closer = rest.map((next) => {
    const between = alongArc(previous, next, share);
    previous = next;
    return between;
  });
  const [closest, ...others] = closer;
  return closest ? bendThrough([closest, ...others], share) : first;
}

/** Составляющая, перпендикулярная оси, длиной в единицу. */
export const acrossAxis = (direction: Vector, axis: Vector): Vector =>
  unit(subtract(direction, scale(axis, dot(direction, axis))));

/** Куда смотрит лицевая сторона пряди: на макушке вверх, а у висящей пряди в сторону. */
export const facingOfDraped = ([x, y, z]: Vector): Vector => unit([x, max(0, y - BROAD), z + 0.05]);
