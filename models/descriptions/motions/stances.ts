import type { Vector } from "../../build/model-description.ts";
import type { GnomeKind } from "../gnomes/kinds.ts";
import type { Arm, Feet } from "./shot.ts";
import { HALF } from "./workplace.ts";

/** Место, которое нужно телу гнома между руками. */
export type Room = {
  /** На сколько дальше от себя и от середины дед держит руки: впереди у него живот и борода. */
  far: number;
  /** На сколько гномиха отводит вперёд руки, которые проходят перед грудью. */
  bust: number;
};

export const roomOf = ({ belly, bust }: GnomeKind): Room => ({
  far: belly ? 0.1 : 0,
  bust: bust ? 0.05 : 0,
});

/** Высота голеностопа, когда подошва стоит на полу. */
export const ANKLE_ON_FLOOR = 0.247;

/** Гном стоит. */
export const STANDING: Feet = {
  l: { place: [0.19, ANKLE_ON_FLOOR, 0.0], rotation: [0, 14, 0] },
  r: { place: [-0.19, ANKLE_ON_FLOOR, -0.06], rotation: [0, -14, 0] },
};

/** Гном сидит на полу, а куб стоит у него между сапогами. */
export const ON_FLOOR: Feet = {
  l: { place: [0.46, 0.206, 0.5], rotation: [-66, 24, 0], knee: [0.35, 1, 0.1] },
  r: { place: [-0.46, 0.206, 0.5], rotation: [-66, -24, 0], knee: [-0.35, 1, 0.1] },
};

/** Рука, которая упёрлась в пояс. `side` это 1 у левой и -1 у правой. */
export const onBelt = (side: number): Arm => ({
  on: "hips",
  wrist: [side * 0.32, 1.02, 0.03],
  fingers: [-side * 0.5, -0.75, 0.35],
  back: [side * 0.8, -0.45, 0.2],
  elbow: [side, -0.1, -0.6],
});

/** На столько запястье отстоит от середины куба, когда ладонь лежит на его боку. */
export const BESIDE_CUBE = HALF + 0.06;

/** Отражает точку на правую сторону, если `side` равен -1. */
export const onSide = (side: number, [x, y, z]: Vector): Vector => [side * x, y, z];
