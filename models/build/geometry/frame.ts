import type { Shape, Vector } from "../model-description.ts";
import { add, cross, scale, unit } from "./vectors.ts";

/**
 * Местные оси предмета: где он стоит, куда смотрит (ось Z) и где у него верх. Ответ `at` лежит в
 * полях `X`, `Y` и `Z`, а не в новом объекте, потому что форму спрашивают миллионы раз.
 */
export class Frame {
  readonly origin: Vector;
  readonly right: Vector;
  readonly up: Vector;
  readonly forward: Vector;
  X = 0;
  Y = 0;
  Z = 0;

  constructor(origin: Vector, forward: Vector, up: Vector = [0, 1, 0]) {
    this.origin = origin;
    this.forward = unit(forward);
    this.right = unit(cross(up, this.forward));
    this.up = cross(this.forward, this.right);
  }

  /** Переводит точку в местные оси. Следующий вызов заменит ответ. */
  at(px: number, py: number, pz: number): this {
    const { origin, right, up, forward } = this;
    const x = px - origin[0];
    const y = py - origin[1];
    const z = pz - origin[2];
    this.X = x * right[0] + y * right[1] + z * right[2];
    this.Y = x * up[0] + y * up[1] + z * up[2];
    this.Z = x * forward[0] + y * forward[1] + z * forward[2];
    return this;
  }

  /** Переводит точку из местных осей обратно. */
  out(x: number, y: number, z: number): Vector {
    const { origin, right, up, forward } = this;
    return [
      origin[0] + x * right[0] + y * up[0] + z * forward[0],
      origin[1] + x * right[1] + y * up[1] + z * forward[1],
      origin[2] + x * right[2] + y * up[2] + z * forward[2],
    ];
  }

  /** Переводит из местных осей направление. */
  direct(x: number, y: number, z: number): Vector {
    const { right, up, forward } = this;
    return [
      x * right[0] + y * up[0] + z * forward[0],
      x * right[1] + y * up[1] + z * forward[1],
      x * right[2] + y * up[2] + z * forward[2],
    ];
  }
}

/** Куда смотрит поверхность возле точки. */
export const facingOf = (shape: Shape, [x, y, z]: Vector, reach = 0.0015): Vector =>
  unit([
    shape(x + reach, y, z) - shape(x - reach, y, z),
    shape(x, y + reach, z) - shape(x, y - reach, z),
    shape(x, y, z + reach) - shape(x, y, z - reach),
  ]);

/** Дальше этого тела уже нет. */
const farthest = 3;

/**
 * Летит от точки `from` в сторону `toward` до поверхности и ставит там оси. Если луч прошёл мимо тела,
 * отдаёт `undefined`.
 */
export function findLanding(
  shape: Shape,
  from: Vector,
  toward: Vector,
  up?: Vector,
): Frame | undefined {
  const way = unit(toward);
  let flown = 0;
  for (let attempt = 0; attempt < 200; attempt++) {
    const left = shape(
      from[0] + way[0] * flown,
      from[1] + way[1] * flown,
      from[2] + way[2] * flown,
    );
    if (left < 0.0002) break;
    flown += Math.max(left * 0.7, 0.0003);
    if (flown > farthest) return undefined;
  }
  const point = add(from, scale(way, flown));
  return new Frame(point, facingOf(shape, point, 0.006), up);
}

/** То же для тела, мимо которого пройти нельзя. Так заклёпки и пряжки садятся ровно на тело. */
export function landOn(shape: Shape, from: Vector, toward: Vector, up?: Vector): Frame {
  const frame = findLanding(shape, from, toward, up);
  if (!frame) throw new Error(`луч из точки ${from} прошёл мимо тела`);
  return frame;
}

/** Ставит тело, описанное в местных осях, на своё место. */
export const inFrame =
  (frame: Frame, shape: Shape): Shape =>
  (x, y, z) => {
    const { X, Y, Z } = frame.at(x, y, z);
    return shape(X, Y, Z);
  };
