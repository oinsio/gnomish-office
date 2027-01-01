import { add, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { degree } from "../../build/skeleton/rotations.ts";
import { NECK } from "../gnomes/knots.ts";
import { BROAD } from "./directions.ts";

const { cos, sin } = Math;

/** То, что волосам нужно знать о голове гнома. */
export type HairyHead = {
  /** Голова без лица и ушей. */
  skull: Shape;
  /** Насколько точка выше края волос. */
  hairline: Shape;
};

/** Середина головы, от неё отсчитаны все направления. */
export const MIDDLE: Vector = [0, NECK + 0.36, -0.04];
const forehead = unit([0, -0.1, 1]);
const crown = unit([0, 1, 0.1]);

/** Направление от середины головы к точке. */
export const outward = (point: Vector): Vector => unit(subtract(point, MIDDLE));

/** Точка в стороне `direction` на расстоянии `distance` от середины головы. */
export const fromMiddle = (direction: Vector, distance: number): Vector =>
  add(MIDDLE, scale(direction, distance));

/**
 * Направление по двум углам: `tilt` ведёт ото лба через макушку к затылку, а `turn` уводит в сторону.
 */
export const towards = (tilt: number, turn: number): Vector =>
  unit(
    add(
      scale(forehead, cos(tilt)),
      add(scale(crown, sin(tilt) * cos(turn)), [sin(tilt) * sin(turn), 0, 0]),
    ),
  );

/** Направление на место вокруг головы: 0 градусов у лица, 180 на затылке. */
export const aroundHead = (side: number, angle: number, height = BROAD): Vector =>
  unit([side * sin(angle * degree), (height - MIDDLE[1]) / 0.33, cos(angle * degree)]);

/** Направление на место возле пробора: 90 градусов на макушке, 180 на затылке. */
export const besideParting = (aside: number, angle: number, parting = 0): Vector =>
  unit([parting + aside * 0.03, sin(angle * degree), cos(angle * degree)]);

/** Голова, по которой кладут пряди. */
export type HeadMap = HairyHead & {
  /** Сколько от середины головы до кожи. */
  radius: (direction: Vector) => number;
  /** Точка на высоте `height` над кожей. */
  above: (direction: Vector, height: number) => Vector;
  /** Под каким наклоном начинаются волосы в стороне `turn`. */
  rootsAt: (turn: number) => number | null;
};

const attempts = 60;
const onSkin = 0.0005;

export function createHeadMap({ skull, hairline }: HairyHead): HeadMap {
  /** Идёт снаружи к середине, пока не дойдёт до кожи. */
  function radius(direction: Vector): number {
    let distance = 0.9;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const left = skull(...fromMiddle(direction, distance));
      if (left < onSkin) break;
      distance -= left * 0.8;
    }
    return distance;
  }

  const above = (direction: Vector, height: number) =>
    fromMiddle(direction, radius(direction) + height);

  function rootsAt(turn: number): number | null {
    for (let tilt = 20; tilt < 150; tilt++) {
      const direction = towards(tilt * degree, turn);
      if (hairline(...above(direction, 0)) > 0) return tilt * degree;
    }
    return null;
  }

  return { skull, hairline, radius, above, rootsAt };
}
