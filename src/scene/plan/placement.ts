import type { PropRole } from "../roles.ts";

/** Размеры зала в метрах. Середина зала стоит в начале координат. */
export type Hall = { width: number; depth: number };

export const isSameHall = (first: Hall, second: Hall) =>
  first.width === second.width && first.depth === second.depth;

/** Точка на полу: вправо и к ближней стене от середины зала. */
export type Point = { x: number; z: number };

/** Прямоугольник на полу: его середина и размеры. */
export type Area = Point & { width: number; depth: number };

/** Предмет на своём месте. */
export type Placement = Point & {
  role: PropRole;
  /** Поворот вокруг вертикали в радианах. Без поворота предмет смотрит на ближнюю стену. */
  turn: number;
};

/** Куда повёрнут предмет. */
export const Turn = {
  toNear: 0,
  toRight: Math.PI / 2,
  toFar: Math.PI,
  toLeft: -Math.PI / 2,
} as const;

/** Места в ряд с шагом `step`, середина ряда стоит в точке `middle`. */
export const spread = (count: number, step: number, middle = 0): number[] =>
  Array.from({ length: count }, (_, index) => middle + (index - (count - 1) / 2) * step);
