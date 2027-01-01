import { add, cross, dot, length, scale } from "../geometry/vectors.ts";
import type { Vector } from "../model-description.ts";

const { abs, cos, hypot, PI, sin, sqrt } = Math;

/** Поворот, записанный четырьмя числами (кватернион). Последнее равно 1, если поворота нет. */
export type Rotation = [x: number, y: number, z: number, w: number];

export const noRotation: Rotation = [0, 0, 0, 1];
export const degree = PI / 180;

/** Меньше этого направления считаем противоположными. */
const almostOpposite = 1e-6;

/** Сначала поворачивает как `second`, потом как `first`. */
export const combine = ([x, y, z, w]: Rotation, [a, b, c, d]: Rotation): Rotation => [
  w * a + x * d + y * c - z * b,
  w * b - x * c + y * d + z * a,
  w * c + x * b - y * a + z * d,
  w * d - x * a - y * b - z * c,
];

/** Тот же поворот в обратную сторону. */
export const reverse = ([x, y, z, w]: Rotation): Rotation => [-x, -y, -z, w];

/** Поворачивает вектор. */
export function turn(rotation: Rotation, vector: Vector): Vector {
  const axis: Vector = [rotation[0], rotation[1], rotation[2]];
  const side = scale(cross(axis, vector), 2);
  return add(add(vector, scale(side, rotation[3])), cross(axis, side));
}

/**
 * То же направление длиной в единицу. От `unit` из `vectors.ts` отличается последними знаками, потому
 * что умножает на обратную длину. Движения посчитаны именно так.
 */
export const toUnit = (vector: Vector): Vector => scale(vector, 1 / (length(vector) || 1));

/** Поворот вокруг оси на угол. */
export const around = (axis: Vector, angle: number): Rotation => [
  ...scale(toUnit(axis), sin(angle / 2)),
  cos(angle / 2),
];

/** Самый короткий поворот от одного направления к другому. */
export function between(from: Vector, to: Vector): Rotation {
  const axis = cross(from, to);
  const w = 1 + dot(from, to);
  if (w < almostOpposite) {
    return around(cross(from, abs(from[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]), PI);
  }
  const size = hypot(...axis, w);
  return [...scale(axis, 1 / size), w / size];
}

/** Поворот, который ставит оси X, Y и Z вдоль названных направлений. */
export function rotationOfAxes(x: Vector, y: Vector, z: Vector): Rotation {
  const trace = x[0] + y[1] + z[2];
  // Делим на самое большое из четырёх чисел, иначе погрешность выросла бы.
  if (trace > 0) {
    const s = sqrt(trace + 1) * 2;
    return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = sqrt(1 + x[0] - y[1] - z[2]) * 2;
    return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
  }
  if (y[1] > z[2]) {
    const s = sqrt(1 + y[1] - x[0] - z[2]) * 2;
    return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
  }
  const s = sqrt(1 + z[2] - x[0] - y[1]) * 2;
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}
