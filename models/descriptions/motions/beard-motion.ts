import { clamp } from "../../build/geometry/numbers.ts";
import { add, dot, length, scale, subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { boneNumber, durationOf, type Place, pose } from "../../build/skeleton/pose.ts";
import { reverse, turn } from "../../build/skeleton/rotations.ts";
import type { BeardShape } from "../gnomes/kinds.ts";
import {
  boneNamed,
  type GnomeMotion,
  type JointBone,
  type RoundedTrack,
  SIDES,
} from "./skeleton-parts.ts";
import { BEARD_LOCKS, beardBones } from "./soft-bones.ts";

// Отводит бороду от рук. Для каждого кадра ищет наименьший сдвиг прядей, при котором ни одна не
// проходит сквозь руку.

const { ceil, max, sqrt } = Math;

const framesPerSecond = 12;
/** Меньший сдвиг не виден. */
const invisible = 0.004;

/** Как далеко прядь можно отвести по каждой оси. */
const LIMITS = [
  [-0.24, 0.24],
  [-0.03, 0.16],
  [0, 0.16],
] as const;

/** С каких сдвигов начинать поиск: на месте, влево, вправо, вверх и вперёд. */
const STARTS: Vector[] = [
  [0, 0, 0],
  [0.16, 0, 0],
  [-0.16, 0, 0],
  [0, 0.12, 0.03],
  [0, 0.05, 0.13],
];

/** Сначала двигаем среднюю прядь, потом крайние. */
const SEARCH_ORDER = [1, 0, 2];
const axes = [0, 1, 2] as const;

/** Сдвиги левой, средней и правой прядей. */
type Shifts = Vector[];

/** Точка бороды: доли прядей, доля всех прядей вместе, место от головы и место от груди. */
type BeardPoint = { locks: number[]; share: number; fromHead: Vector; fromChest: Vector };

/** Часть руки: палочка с круглыми концами. */
type Limb = { start: Vector; along: Vector; square: number; radius: number };

/** Какие кости задают часть руки, какой отрезок между ними взять и какой толщины. */
const LIMB_PARTS = [
  { from: "upperarm", to: "lowerarm", start: 0.35, end: 1, radius: 0.118 },
  { from: "lowerarm", to: "wrist", start: 0, end: 1, radius: 0.105 },
  { from: "hand", to: "handslot", start: -0.2, end: 0.8, radius: 0.105 },
];

/** Верх бороды почти целиком держится за подбородок, его пряди не отвести. */
const firmShare = 0.3;

function beardPoints(
  beard: Vector[],
  chin: BeardShape | undefined,
  head: Place,
  chest: Place,
): BeardPoint[] {
  return beard
    .map((point) => {
      const [onHead = 0, ...locks] = beardBones(...point, chin).map(([, share]) => share);
      return {
        locks,
        share: 1 - onHead,
        fromHead: subtract(point, head.place),
        fromChest: subtract(point, chest.place),
      };
    })
    .filter(({ share }) => share > firmShare);
}

/** Насколько точка вошла в руки. Глубокое место значит намного больше мелкого. */
function depthIn(limbs: Limb[], x: number, y: number, z: number): number {
  let sum = 0;
  for (const { start, along, square, radius } of limbs) {
    const px = x - start[0];
    const py = y - start[1];
    const pz = z - start[2];
    const share = clamp((px * along[0] + py * along[1] + pz * along[2]) / square);
    const away = sqrt(
      (px - along[0] * share) ** 2 + (py - along[1] * share) ** 2 + (pz - along[2] * share) ** 2,
    );
    const depth = radius - away;
    if (depth > 0) sum += depth * depth;
  }
  return sum;
}

/** Кадр: руки и точки бороды без сдвига в осях груди, её пряди и сдвиги в прошлом кадре. */
type Frame = { limbs: Limb[]; places: Vector[]; points: BeardPoint[]; before: Shifts };

/** Насколько плох сдвиг пряди `lock`: далеко от места, от прошлого кадра и от соседей. */
function strain(lock: number, shift: Vector, shifts: Shifts, before: Vector): number {
  let sum = 0;
  for (const axis of axes) {
    sum += shift[axis] ** 2 + 6 * (shift[axis] - before[axis]) ** 2;
    for (const neighbour of [shifts[lock - 1], shifts[lock + 1]]) {
      if (neighbour) sum += 2.5 * (shift[axis] - neighbour[axis]) ** 2;
    }
  }
  return sum;
}

/** Цена сдвига пряди. Дороже всего прядь, которая проходит сквозь руку. */
function costOf(lock: number, shift: Vector, shifts: Shifts, frame: Frame): number {
  const { limbs, places, points, before } = frame;
  const [left, middle, right] = shifts as [Vector, Vector, Vector];
  const own = shifts[lock] as Vector;
  let sum = strain(lock, shift, shifts, before[lock] as Vector);
  points.forEach(({ locks }, index) => {
    const weight = locks[lock] as number;
    if (weight < 0.05) return;
    const place = places[index] as Vector;
    const [toLeft, toMiddle, toRight] = locks as [number, number, number];
    const along = (axis: 0 | 1 | 2) =>
      place[axis] +
      left[axis] * toLeft +
      middle[axis] * toMiddle +
      right[axis] * toRight +
      (shift[axis] - own[axis]) * weight;
    sum += 400 * weight * depthIn(limbs, along(0), along(1), along(2));
  });
  return sum;
}

type Found = { shift: Vector; cost: number };

/** Шаги поиска: ось и направление. */
const STEPS = axes.flatMap((axis) => [
  { axis, sign: 1 },
  { axis, sign: -1 },
]);

function moved(shift: Vector, axis: 0 | 1 | 2, by: number): Vector {
  const next: Vector = [...shift];
  next[axis] = clamp(next[axis] + by, ...LIMITS[axis]);
  return next;
}

/** Пробует шагнуть в каждую сторону и остаётся там, где цена ниже. */
function takeSteps(from: Found, size: number, cost: (shift: Vector) => number): Found {
  let found = from;
  for (const { axis, sign } of STEPS) {
    const shift = moved(found.shift, axis, sign * size);
    const next = cost(shift);
    if (next < found.cost - 1e-6) found = { shift, cost: next };
  }
  return found;
}

/** Идёт от начального сдвига маленькими шагами, пока цена падает. */
function descend(start: Vector, cost: (shift: Vector) => number): Found {
  let found: Found = { shift: start, cost: cost(start) };
  for (const size of [0.05, 0.015]) {
    for (let round = 0; round < 8; round++) {
      const next = takeSteps(found, size, cost);
      if (next === found) break;
      found = next;
    }
  }
  return found;
}

/** Лучший сдвиг одной пряди, если остальные стоят на месте. */
function bestShift(lock: number, shifts: Shifts, frame: Frame): Vector {
  const cost = (shift: Vector) => costOf(lock, shift, shifts, frame);
  const own = shifts[lock] as Vector;
  let best: Found = { shift: own, cost: cost(own) };
  for (const start of [own, ...STARTS]) {
    const found = descend(start, cost);
    if (found.cost < best.cost - 1e-4) best = found;
  }
  return best.shift;
}

/** Отводит пряди в одном кадре. Если борода руки не касается и уже вернулась, оставляет её. */
function combFrame(frame: Frame): Shifts {
  const { limbs, places, before } = frame;
  const isTouched = places.some((place) => depthIn(limbs, ...place) > 0);
  if (!isTouched && before.every((shift) => length(shift) <= invisible)) return before;
  const shifts = [...before];
  for (let round = 0; round < 2; round++) {
    for (const lock of SEARCH_ORDER) shifts[lock] = bestShift(lock, shifts, frame);
  }
  return shifts;
}

/** Руки и точки бороды в осях груди. Так сдвиг прядей сразу становится движением костей. */
function seenFromChest(bones: JointBone[], now: Place[], points: BeardPoint[]) {
  const placeOf = (name: string) => now[boneNumber(bones, name)] as Place;
  const head = placeOf("head");
  const chest = placeOf("chest");
  const fromChest = (point: Vector) => turn(reverse(chest.rotation), subtract(point, chest.place));
  const limbs = SIDES.flatMap(({ suffix }) =>
    LIMB_PARTS.map(({ from, to, start, end, radius }): Limb => {
      const joint = fromChest(placeOf(`${from}.${suffix}`).place);
      const toNext = subtract(fromChest(placeOf(`${to}.${suffix}`).place), joint);
      const along = scale(toNext, end - start);
      return { start: add(joint, scale(toNext, start)), along, square: dot(along, along), radius };
    }),
  );
  const places = points.map(({ share, fromHead, fromChest: onChest }) => {
    const withHead = fromChest(add(head.place, turn(head.rotation, fromHead)));
    return add(scale(withHead, 1 - share), scale(onChest, share));
  });
  return { limbs, places };
}

/** Сдвиг между соседними кадрами сглажен, поэтому прядь не дёргается. */
const smoothed = (before: Vector, here: Vector, after: Vector): Vector =>
  add(scale(here, 0.5), scale(add(before, after), 0.25));

/** Движение прядей бороды. Прядь, которой руки не мешают, остаётся без дорожки. */
export function moveBeard(
  bones: JointBone[],
  motion: GnomeMotion,
  rest: Place[],
  { beard = [], chin }: { beard?: Vector[]; chin?: BeardShape },
): RoundedTrack[] {
  const restOf = (name: string) => rest[boneNumber(bones, name)] as Place;
  const points = beardPoints(beard, chin, restOf("head"), restOf("chest"));
  const duration = durationOf(motion);
  const count = max(2, ceil(duration * framesPerSecond));
  const momentAt = (frame: number) => (frame * duration) / count;
  const frames: Shifts[] = [];
  let before: Shifts = BEARD_LOCKS.map(() => [0, 0, 0]);

  function comb(frame: number) {
    const now = pose(bones, motion, momentAt(frame));
    before = combFrame({ ...seenFromChest(bones, now, points), points, before });
  }

  // Движение по кругу проходим дважды, чтобы конец сошёлся с началом.
  if (!motion.isOnce) for (let frame = 0; frame < count; frame++) comb(frame);
  for (let frame = 0; frame <= count; frame++) {
    comb(motion.isOnce ? frame : frame % count);
    frames.push(before);
  }

  const time = Float32Array.from(frames, (_, frame) => momentAt(frame));
  return BEARD_LOCKS.flatMap((name, lock): RoundedTrack[] => {
    const shiftAt = (frame: number) => {
      const known = motion.isOnce ? clamp(frame, 0, count) : (frame + count) % count;
      return (frames[known] as Shifts)[lock] as Vector;
    };
    if (frames.every((shifts) => length(shifts[lock] as Vector) < invisible)) return [];
    const { place } = boneNamed(bones, name);
    const places = frames.flatMap((_, frame) =>
      add(place, smoothed(shiftAt(frame - 1), shiftAt(frame), shiftAt(frame + 1))),
    );
    return [
      { name, path: "translation", times: time, values: Float32Array.from(places), mode: "LINEAR" },
    ];
  });
}
