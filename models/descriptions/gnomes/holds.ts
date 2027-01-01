import { cross, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { ARM_HEIGHT } from "./figure.ts";

/** Хват на левой ладони. Мерки даны для ладони размером 1. */
export type Hold = {
  /** Через какую точку проходит предмет. */
  at: Vector;
  /** Куда смотрит его рабочий конец. */
  along: Vector;
  /** С какой стороны большой палец и где тыльная сторона ладони. */
  side: Vector;
  top: Vector;
};

function hold(at: Vector, way: Vector): Hold {
  const along = unit(way);
  const side = unit(subtract([0, 0, 1], scale(along, along[2])));
  return { at, along, side, top: cross(side, along) };
}

export const HOLDS = {
  /** Карандаш и паяльник гном держит в трёх пальцах, как ручку. */
  pen: hold([1, -0.072, 0.083], [0.78, -0.605, -0.15]),
  /** Рукоять отвёртки лежит в ладони наискосок и упирается торцом в её основание. */
  driver: hold([0.875, -0.068, 0.01], [0.79, -0.1, 0.6]),
};

/** Где ладонь прикреплена к руке. */
export const PALM: Vector = [0.775, ARM_HEIGHT, 0];
