import { add, cross, scale, subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import {
  boneNumber,
  carry,
  durationOf,
  momentsOf,
  type Place,
  pose,
} from "../../build/skeleton/pose.ts";
import {
  around,
  combine,
  degree,
  type Rotation,
  reverse,
  toUnit,
  turn,
} from "../../build/skeleton/rotations.ts";
import { LEG_ASIDE } from "../gnomes/figure.ts";
import {
  boneNamed,
  type GnomeMotion,
  type JointBone,
  type RoundedTrack,
  SIDES,
  type Side,
} from "./skeleton-parts.ts";

// Человечки KayKit стройнее гномов, поэтому толстые ноги в сапогах заходили бы друг в друга.

const { min, sqrt } = Math;

export type Ball = { middle: Vector; radius: number };

/** Часть левой ноги: от какого места до какого она идёт, радиус на концах и число шаров. */
type LegPart = { bone: string; from: Vector; to: Vector; radii: [number, number]; count: number };

const LEG_PARTS: LegPart[] = [
  {
    bone: "upperleg",
    from: [0.12, 0.8, 0],
    to: [LEG_ASIDE, 0.5, 0.008],
    radii: [0.12, 0.114],
    count: 6,
  },
  {
    bone: "lowerleg",
    from: [0.157, 0.45, 0],
    to: [0.157, 0.38, 0],
    radii: [0.126, 0.134],
    count: 3,
  },
  {
    bone: "lowerleg",
    from: [LEG_ASIDE, 0.35, -0.01],
    to: [LEG_ASIDE, 0.25, -0.01],
    radii: [0.134, 0.108],
    count: 3,
  },
  {
    bone: "foot",
    from: [0.158, 0.12, -0.05],
    to: [0.16, 0.11, 0.05],
    radii: [0.108, 0.115],
    count: 3,
  },
  {
    bone: "toes",
    from: [0.166, 0.105, 0.12],
    to: [0.169, 0.105, 0.19],
    radii: [0.12, 0.126],
    count: 3,
  },
];

/** Объём ноги шарами: место у стоящего гнома и радиус вместе со штанами и сапогом. */
const LEG_BALLS = LEG_PARTS.flatMap(({ bone, from, to, radii: [first, last], count }) =>
  Array.from({ length: count }, (_, index) => {
    const share = index / (count - 1);
    return {
      bone,
      middle: add(from, scale(subtract(to, from), share)),
      radius: first + (last - first) * share,
    };
  }),
);

export const distanceBetween = (a: Vector, b: Vector): number =>
  sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

/** Где нога гнома в позе `now`. `rest` это поза стоящего гнома. */
export const legBalls = (
  bones: JointBone[],
  rest: Place[],
  now: Place[],
  { suffix, sign }: Side,
): Ball[] =>
  LEG_BALLS.map(({ bone, middle: [x, y, z], radius }) => {
    const number = boneNumber(bones, `${bone}.${suffix}`);
    const middle: Vector = [sign * x, y, z];
    return { middle: carry(rest[number] as Place, now[number] as Place, middle), radius };
  });

/** Столько шаров у паха соседствуют всегда, их не сравниваем. */
const groinBalls = 2;
/** На столько ноги могут заходить друг в друга. */
const allowedOverlap = 0.01;
const mostTurns = 40;

/** Просвет между ногами в самом тесном месте движения. */
function gapOf(bones: JointBone[], motion: GnomeMotion, rest: Place[]): number {
  let gap = 9;
  for (const time of momentsOf(motion, 8)) {
    const now = pose(bones, motion, time);
    const [left = [], right = []] = SIDES.map((side) =>
      legBalls(bones, rest, now, side).slice(groinBalls),
    );
    for (const a of left) {
      for (const b of right) {
        gap = min(gap, distanceBetween(a.middle, b.middle) - a.radius - b.radius);
      }
    }
  }
  return gap;
}

const isThigh = ({ name }: RoundedTrack) => name.startsWith("upperleg.");

/**
 * В исходных движениях бёдра ещё и съезжаются. Толстым ногам гнома там не поместиться, поэтому сустав
 * остаётся на своём месте.
 */
function keepJointsApart(bones: JointBone[], track: RoundedTrack): RoundedTrack {
  if (!isThigh(track) || track.path !== "translation") return track;
  const [x] = boneNamed(bones, track.name).place;
  return { ...track, values: track.values.map((value, at) => (at % 3 === 0 ? x : value)) };
}

/** Поворачивает каждый кадр дорожки. */
function turnTrack(track: RoundedTrack, by: Rotation): RoundedTrack {
  const v = Float32Array.from(track.values);
  for (let at = 0; at < v.length; at += 4) {
    v.set(combine(by, [...v.slice(at, at + 4)] as Rotation), at);
  }
  return { ...track, values: v };
}

/** Какую ногу отводить и вокруг какой оси. Отводим ту, что поднята выше. */
function chooseLeg(bones: JointBone[], motion: GnomeMotion) {
  const now = pose(bones, motion, durationOf(motion) / 2);
  const placeOf = (name: string) => now[boneNumber(bones, name)] as Place;
  const isLeftHigher = placeOf("lowerleg.l").place[1] > placeOf("lowerleg.r").place[1];
  const { suffix, sign } = SIDES[isLeftHigher ? 0 : 1] as Side;
  const thigh = `upperleg.${suffix}`;
  const way = toUnit(subtract(placeOf(`lowerleg.${suffix}`).place, placeOf(thigh).place));
  const inHips = turn(reverse(placeOf("hips").rotation), way);
  return { thigh, axis: cross(inHips, [sign, 0, 0]) };
}

/** Разводит бёдра, если ноги заходят друг в друга. Угол один на всё движение, поэтому ноги не дрожат. */
export function keepLegsApart(bones: JointBone[], motion: GnomeMotion, rest: Place[]): GnomeMotion {
  let apart = {
    ...motion,
    tracks: motion.tracks.map((track) => keepJointsApart(bones, track)),
  };
  const thighTurns = apart.tracks.filter((track) => isThigh(track) && track.path === "rotation");
  if (thighTurns.length < SIDES.length) return apart;
  const { thigh, axis } = chooseLeg(bones, apart);
  const byDegree = around(axis, degree);
  for (let turns = 0; turns < mostTurns; turns++) {
    if (gapOf(bones, apart, rest) >= -allowedOverlap) break;
    apart = {
      ...apart,
      tracks: apart.tracks.map((track) =>
        track.name === thigh && track.path === "rotation" ? turnTrack(track, byDegree) : track,
      ),
    };
  }
  return apart;
}
