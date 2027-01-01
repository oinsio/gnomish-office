import { clamp, step } from "../../build/geometry/numbers.ts";
import { add, scale, subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { boneNumber, momentsOf, type Place, pose } from "../../build/skeleton/pose.ts";
import {
  around,
  combine,
  degree,
  type Rotation,
  reverse,
  turn,
} from "../../build/skeleton/rotations.ts";
import type { GnomeKind } from "../gnomes/kinds.ts";
import { type Ball, distanceBetween, legBalls } from "./leg-room.ts";
import {
  boneNamed,
  type GnomeMotion,
  type JointBone,
  type RoundedTrack,
  SIDES,
} from "./skeleton-parts.ts";
import { APRON_HINGES, hem } from "./soft-bones.ts";

// Подол лежит на бёдрах: его тянет вниз, а ноги поднимают ровно настолько, насколько мешают.

const { atan2, cos, max, min, sin } = Math;

/** На столько градусов половины подола развёрнуты в стороны, когда гном стоит. */
const restSpread = 24;
const highestLift = 100 * degree;
const farthestRise = 0.15;
const mostAttempts = 90;
/** Чем больше число, тем охотнее подол отходит от тела вместо поворота. */
const riseWeight = 0.006;

/** Точка подола и то, насколько её ведут половины подола и таз. */
type HemPoint = { point: Vector; halves: [left: number, right: number]; hips: number };

/** Как стоит половина подола: на какой угол поднята и насколько отошла от тела. */
type Half = { lift: number; rise: number };

/** Насколько нога мешает половине подола и далеко ли это от ремня. */
type Push = { depth: number; arm: number };

function hemPoints({ waist, belly }: GnomeKind): HemPoint[] {
  const rows = [0, 1, 2, 3, 4, 5];
  const columns = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
  return rows.flatMap((row) =>
    columns.map((column) => {
      const y = 0.86 - row * 0.055;
      const angle = column * 0.17;
      const down = clamp((0.94 - y) / 0.38);
      const point: Vector = [
        sin(angle) * (waist + 0.026 + 0.075 * down),
        y,
        cos(angle) * (waist * 0.84 + 0.05 + (belly ? 0.03 : 0.018) + 0.06 * down),
      ];
      const [left, right, hips] = hem(point[0], y);
      return { point, halves: [left, right], hips };
    }),
  );
}

/**
 * Поворот половины подола. `sign` говорит, левая она или правая, а `sway` кренит её. Поднятый подол
 * распрямляется, иначе он стоит над коленями аркой.
 */
const hang = (sign: number, lift: number, sway: number): Rotation =>
  combine(
    around([0, 0, 1], sway),
    combine(
      around([1, 0, 0], -lift),
      around([0, 1, 0], sign * restSpread * degree * step(0.35, 1.3, lift)),
    ),
  );

/** Куда от ремня отошла половина подола. */
const riseOf = ({ lift, rise }: Half): Vector => [0, sin(lift) * rise, cos(lift) * rise];

/** Левая половина развёрнута в одну сторону, правая в другую. */
const halfSign = (half: number) => (half === 0 ? -1 : 1);

/** Где точка подола, когда обе половины стоят так. */
function placeHemPoints(points: HemPoint[], halves: Half[], sway: number): Vector[] {
  const moves = halves.map((half, index) => {
    const [, hinge] = APRON_HINGES[index] as [string, Vector];
    return {
      hinge,
      moved: add(hinge, riseOf(half)),
      rotation: hang(halfSign(index), half.lift, sway),
    };
  });
  return points.map(({ point, halves: shares, hips }) =>
    moves.reduce(
      (sum, { hinge, moved, rotation }, index) => {
        const place = add(moved, turn(rotation, subtract(point, hinge)));
        return add(sum, scale(place, shares[index] as number));
      },
      scale(point, hips),
    ),
  );
}

/** Где ноги сильнее всего мешают каждой половине. */
function findPushes(points: HemPoint[], placed: Vector[], legs: Ball[]): Push[] {
  const pushes: Push[] = APRON_HINGES.map(() => ({ depth: 0, arm: 0 }));
  points.forEach(({ point, halves }, at) => {
    const place = placed[at] as Vector;
    for (const { middle, radius } of legs) {
      const depth = radius - distanceBetween(place, middle);
      if (depth <= 0.003) continue;
      pushes.forEach((push, half) => {
        if ((halves[half] as number) <= 0.15 || depth <= push.depth) return;
        const [, hinge] = APRON_HINGES[half] as [string, Vector];
        push.depth = depth;
        push.arm = hinge[1] - point[1];
      });
    }
  });
  return pushes;
}

/**
 * Бедро сидящего поднимается выше ремня, поэтому подол не только поворачивается, но и отходит от
 * тела: так он ложится сверху на ноги.
 */
function pushAway({ lift, rise }: Half, { depth, arm }: Push): Half {
  if (depth === 0) return { lift, rise };
  const give = arm * arm + riseWeight;
  return {
    lift: min(highestLift, lift + ((depth * arm) / give) * 0.6),
    rise: min(farthestRise, rise + ((depth * riseWeight) / give) * 0.6),
  };
}

/** Кладёт подол в одном кадре. `down` говорит, куда тянет вес, если смотреть от таза. */
function layHem(points: HemPoint[], legs: Ball[], down: Vector): { halves: Half[]; sway: number } {
  const fallen = 1 - clamp(-down[1]);
  // Стоящему гному подол оставляем как вылеплен, а у наклонившегося и лежащего он падает по весу.
  const lift =
    max(0, atan2(down[2], -down[1]) * (1 - fallen)) * 0.8 -
    restSpread * degree * step(0.05, 0.7, fallen);
  const sway = clamp(down[0], -1, 1) * 0.12;
  let halves: Half[] = APRON_HINGES.map(() => ({ lift, rise: 0 }));
  for (let attempt = 0; attempt < mostAttempts; attempt++) {
    const pushes = findPushes(points, placeHemPoints(points, halves, sway), legs);
    if (pushes.every(({ depth }) => depth === 0)) break;
    halves = halves.map((half, index) => pushAway(half, pushes[index] as Push));
  }
  return { halves, sway };
}

/** Сглаживает движение, но ни в одном кадре не опускает подол ниже нужного. */
function smooth(values: number[]): number[] {
  const last = values.length - 1;
  const around3 = (list: number[], at: number) =>
    [list[max(0, at - 1)], list[at], list[min(last, at + 1)]] as [number, number, number];
  const highest = values.map((_, at) => max(...around3(values, at)));
  return highest.map((_, at) => {
    const [before, here, after] = around3(highest, at);
    return (before + here * 2 + after) / 4;
  });
}

/** Движение подола: по две дорожки на каждую половину. */
export function moveApron(
  bones: JointBone[],
  motion: GnomeMotion,
  rest: Place[],
  gnome: GnomeKind,
): RoundedTrack[] {
  const time = momentsOf(motion, 20);
  const points = hemPoints(gnome);
  const hipsNumber = boneNumber(bones, "hips");
  const frames = Array.from(time, (moment) => {
    const now = pose(bones, motion, moment);
    const hips = now[hipsNumber] as Place;
    const toHips = reverse(hips.rotation);
    const legs = SIDES.flatMap((side) => legBalls(bones, rest, now, side)).map(
      ({ middle, radius }) => ({
        middle: add((rest[hipsNumber] as Place).place, turn(toHips, subtract(middle, hips.place))),
        radius: radius + 0.02,
      }),
    );
    return layHem(points, legs, turn(toHips, [0, -1, 0]));
  });
  return APRON_HINGES.flatMap(([name], index): RoundedTrack[] => {
    const own = frames.map(({ halves }) => halves[index] as Half);
    const lifts = smooth(own.map(({ lift }) => lift));
    const rises = smooth(own.map(({ rise }) => rise));
    const { place } = boneNamed(bones, name);
    const turns = frames.flatMap(({ sway }, at) =>
      hang(halfSign(index), lifts[at] as number, sway),
    );
    const places = lifts.flatMap((lift, at) =>
      add(place, riseOf({ lift, rise: rises[at] as number })),
    );
    return [
      { name, path: "rotation", times: time, values: Float32Array.from(turns), mode: "LINEAR" },
      { name, path: "translation", times: time, values: Float32Array.from(places), mode: "LINEAR" },
    ];
  });
}
