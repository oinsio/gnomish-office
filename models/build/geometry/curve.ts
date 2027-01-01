import type { Vector } from "../model-description.ts";
import { clamp } from "./numbers.ts";
import { subtract, unit } from "./vectors.ts";

/** Гладкая линия через заданные точки. Начинается при 0 и кончается при 1. */
export function curve(points: Vector[]): (share: number) => Vector {
  const last = points.length - 1;
  const pointAt = (index: number) => points[clamp(index, 0, last)] as Vector;
  return (share) => {
    const index = Math.min(last - 1, Math.floor(share * last));
    const u = share * last - index;
    const [before, from, to, after] = [
      pointAt(index - 1),
      pointAt(index),
      pointAt(index + 1),
      pointAt(index + 2),
    ] as const;
    const along = (axis: 0 | 1 | 2) => {
      const [a, b, c, d] = [before[axis], from[axis], to[axis], after[axis]] as const;
      return (
        0.5 *
        (2 * b +
          (c - a) * u +
          (2 * a - 5 * b + 4 * c - d) * u * u +
          (3 * b - a - 3 * c + d) * u * u * u)
      );
    };
    return [along(0), along(1), along(2)];
  };
}

/**
 * Куда идёт линия в этом месте. Смотрим на две точки по разные стороны от него, на расстоянии `reach`
 * в долях длины.
 */
export const directionAlong = (
  line: (share: number) => Vector,
  share: number,
  reach: number,
): Vector => unit(subtract(line(Math.min(1, share + reach)), line(Math.max(0, share - reach))));
