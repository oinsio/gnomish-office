import { curve, directionAlong } from "../../build/geometry/curve.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { dot, length, scale, subtract } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";

/** Линия хвоста от крестца до кончика. */
export const TAIL = curve([
  [0, 0.335, -0.235],
  [0, 0.345, -0.36],
  [0, 0.41, -0.485],
  [0, 0.53, -0.545],
  [0, 0.66, -0.53],
  [0, 0.77, -0.465],
  [0, 0.84, -0.4],
]);

/**
 * Где на хвосте суставы, в долях его длины. Их пять, поэтому хвост гнётся плавно и может обнять
 * спящего котёнка.
 */
export const BENDS = [0.05, 0.3, 0.46, 0.62, 0.79];

/** Имя кости хвоста. Номера идут от крестца. */
export const tailBone = (index: number) => `Tail_${index + 1}`;

/** Куда идёт хвост в этом месте. */
export const tailDirection = (share: number): Vector => directionAlong(TAIL, share, 0.03);

const segmentCount = 18;

type Segment = { from: Vector; along: Vector; square: number };

/** Хвост из прямых отрезков. До них легко посчитать расстояние. */
const segments = Array.from({ length: segmentCount }, (_, index): Segment => {
  const from = TAIL(index / segmentCount);
  const along = subtract(TAIL((index + 1) / segmentCount), from);
  return { from, along, square: dot(along, along) };
});

/** Расстояние до середины хвоста и доля его длины в ближайшем месте. */
export function tailAt(x: number, y: number, z: number): { distance: number; share: number } {
  let distance = 9;
  let share = 0;
  segments.forEach(({ from, along, square }, index) => {
    const point = subtract([x, y, z], from);
    const part = clamp(dot(point, along) / square);
    const here = length(subtract(point, scale(along, part)));
    if (here >= distance) return;
    distance = here;
    share = (index + part) / segmentCount;
  });
  return { distance, share };
}

/** Насколько точка на хвосте, если судить по расстоянию до его середины. По этой доле хвост красят. */
export const onTail = ({ distance, share }: ReturnType<typeof tailAt>): number =>
  step(0.02, 0.07, share) * step(0.13, 0.09, distance);

const thickness = (share: number) =>
  mix(mix(0.034, 0.043, step(0, 0.5, share)), 0.02, step(0.75, 1, share));

export const tailShape: Shape = (x, y, z) => {
  const { distance, share } = tailAt(x, y, z);
  return distance - thickness(share);
};
