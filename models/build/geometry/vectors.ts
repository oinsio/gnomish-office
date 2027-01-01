import type { Vector } from "../model-description.ts";
import { mix } from "./numbers.ts";

/** Точки трёх вершин. */
export type Triangle = [Vector, Vector, Vector];

export const add = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const subtract = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vector, by: number): Vector => [a[0] * by, a[1] * by, a[2] * by];
export const dot = (a: Vector, b: Vector): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Вектор, который перпендикулярен обоим. */
export const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vector): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
/** То же направление длиной в единицу. Нулевой вектор остаётся нулевым. */
export function unit(a: Vector): Vector {
  const size = length(a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
}
/** Составляющая, перпендикулярная оси, длиной в единицу. */
export const acrossAxis = (direction: Vector, axis: Vector): Vector =>
  unit(subtract(direction, scale(axis, dot(direction, axis))));
export const mixVectors = (from: Vector, to: Vector, share: number): Vector => [
  mix(from[0], to[0], share),
  mix(from[1], to[1], share),
  mix(from[2], to[2], share),
];

/** Вершина номер `index` из списка координат подряд. */
export const vectorAt = (numbers: ArrayLike<number>, index: number): Vector => [
  numbers[index * 3] as number,
  numbers[index * 3 + 1] as number,
  numbers[index * 3 + 2] as number,
];

/** Точки трёх вершин треугольника из того же списка. */
export const cornersAt = (numbers: ArrayLike<number>, vertices: Vector): Triangle => [
  vectorAt(numbers, vertices[0]),
  vectorAt(numbers, vertices[1]),
  vectorAt(numbers, vertices[2]),
];

/** Вектор, который смотрит прочь от треугольника. Его длина это удвоенная площадь треугольника. */
export const perpendicularTo = ([a, b, c]: Triangle): Vector =>
  cross(subtract(b, a), subtract(c, a));
