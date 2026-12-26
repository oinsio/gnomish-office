import type { ValueOf } from "../../shared/named-values.ts";
import { type Hall, type Placement, spread, Turn } from "./placement.ts";

/** Стены зала, если смотреть на него в обзоре. */
export const WallSide = { near: "near", far: "far", left: "left", right: "right" } as const;
export type WallSide = ValueOf<typeof WallSide>;

/** Ширина куска стены и плитки пола в моделях всех наборов. */
export const wallPiece = 4;

/** Стена толщиной метр стоит на границе зала, поэтому внутрь она выступает на полметра. */
export const wallInside = 0.5;

/** Ширина дверного проёма в моделях всех наборов. */
export const doorWidth = 2;

/** Половина вывески вместе с запасом. На этом отрезке стена глухая. */
const signReach = 2.8;

const middlesOf = (length: number) => spread(length / wallPiece, wallPiece);

/** Каждый второй кусок стены, считая от угла, с окном. */
const roleAt = (index: number) => (index % 2 === 0 ? "window" : "wall");

function buildFarWall({ width, depth }: Hall): Placement[] {
  const place = { z: -depth / 2, turn: Turn.toNear };
  const middles = middlesOf(width);
  const isBehindSign = (x: number) => Math.abs(x) - wallPiece / 2 < signReach;
  // Знамя висит на первом глухом куске слева от вывески.
  const bannerPlace = Math.max(...middles.filter((x) => x < 0 && !isBehindSign(x)));
  const pieces = middles.map((x, index): Placement => {
    const isBlind = x === bannerPlace || isBehindSign(x);
    return { role: isBlind ? "wall" : roleAt(index), x, ...place };
  });
  return [...pieces, { role: "banner", x: bannerPlace, ...place }];
}

/** Дверь стоит в левой стене, во втором куске от ближнего угла. */
export const placeDoorway = ({ width, depth }: Hall): Placement => ({
  role: "doorway",
  x: -width / 2,
  z: depth / 2 - wallPiece - wallPiece / 2,
  turn: Turn.toRight,
});

/** Стены зала с окнами и одной дверью. */
export function buildWalls(hall: Hall): Record<WallSide, Placement[]> {
  const { width, depth } = hall;
  const sideMiddles = middlesOf(depth);
  const doorway = placeDoorway(hall);
  return {
    [WallSide.far]: buildFarWall(hall),
    [WallSide.near]: middlesOf(width).map((x, index) => ({
      role: roleAt(index),
      x,
      z: depth / 2,
      turn: Turn.toFar,
    })),
    [WallSide.left]: sideMiddles.map((z, index) =>
      z === doorway.z ? doorway : { ...doorway, role: roleAt(index), z },
    ),
    [WallSide.right]: sideMiddles.map((z, index) => ({
      role: roleAt(index),
      x: width / 2,
      z,
      turn: Turn.toLeft,
    })),
  };
}

export const buildFloor = ({ width, depth }: Hall): Placement[] =>
  middlesOf(width).flatMap((x) =>
    middlesOf(depth).map((z) => ({ role: "floor", x, z, turn: Turn.toNear })),
  );
