import { clamp } from "../../build/geometry/numbers.ts";
import {
  add,
  cross,
  dot,
  length,
  mixVectors,
  scale,
  subtract,
} from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import type { Place } from "../../build/skeleton/pose.ts";
import {
  around,
  combine,
  type Rotation,
  reverse,
  rotationOfAxes,
  toUnit,
  turn,
} from "../../build/skeleton/rotations.ts";
import { blendPlaces, type Puppet, rotationOf } from "./puppet.ts";
import type { Arm, Foot, GripArm, HeldArm, PalmArm, ThumbArm } from "./shot.ts";
import type { JointBone, Side } from "./skeleton-parts.ts";

const { abs, atan2, max, PI, sqrt } = Math;

/** Часть направления `way`, перпендикулярная `to`. */
const across = (way: Vector, to: Vector): Vector => toUnit(subtract(way, scale(to, dot(way, to))));

/** Согнутая рука или нога: направления двух костей и то, сколько не хватило до цели. */
type Bent = { first: Vector; second: Vector; short: number };

/** Рука и нога не выпрямляются до конца. */
const straightest = 0.998;

/**
 * Сгибает руку или ногу так, чтобы её конец встал в точку `to`. `bend` говорит, куда смотрит локоть или
 * колено.
 */
function reach([from, to]: [Vector, Vector], [upper, lower]: [number, number], bend: Vector): Bent {
  const toEnd = subtract(to, from);
  const far = length(toEnd);
  const distance = clamp(far, abs(upper - lower) + 0.02, (upper + lower) * straightest);
  const way = toUnit(toEnd);
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const aside = sqrt(max(0, upper * upper - along * along));
  const joint = add(scale(way, along), scale(across(bend, way), aside));
  return {
    first: toUnit(joint),
    second: toUnit(subtract(scale(way, distance), joint)),
    short: max(0, far - (upper + lower) * straightest),
  };
}

/** Кисть: пальцы вдоль `fingers`, большой палец вдоль `thumb`. У правой руки те же оси смотрят в другую сторону. */
const palmRotation = (fingers: Vector, thumb: Vector, sign: number): Rotation =>
  rotationOfAxes(scale(thumb, sign), fingers, scale(cross(thumb, fingers), sign));

/** Что известно о руке до того, как она встала: плечо, длины костей и куда смотрит локоть. */
type ArmTask = {
  sign: 1 | -1;
  /** Переводят точку и направление из описания в мир. */
  at: (point: Vector) => Vector;
  way: (direction: Vector) => Vector;
  reachTo: (wrist: Vector) => Bent;
  shoulder: Vector;
  /** Где в ладони лежит рукоять. */
  slot: Vector;
};

/** Как повёрнута кисть и как согнута рука. */
type PlacedArm = { palm: Rotation; bent: Bent };

/** Рука держит предмет на его кости `seat`. */
function holdTool(arm: HeldArm, { at, way, reachTo }: ArmTask, seat: JointBone): PlacedArm {
  const point = way(arm.point);
  const side = across(way(arm.thumb), point);
  const palm = combine(rotationOfAxes(side, point, cross(side, point)), reverse(seat.rotation));
  return { palm, bent: reachTo(subtract(at(arm.grip), turn(palm, seat.place))) };
}

/** Рука стоит там, где сказано. */
function placePalm(arm: PalmArm | ThumbArm, { sign, at, way, reachTo }: ArmTask): PlacedArm {
  const fingers = way(arm.fingers);
  const bent = reachTo(at(arm.wrist));
  if ("thumb" in arm) {
    return { palm: palmRotation(fingers, across(way(arm.thumb), fingers), sign), bent };
  }
  const thumb = across(cross(fingers, way(arm.back)), fingers);
  return { palm: palmRotation(fingers, sign < 0 ? scale(thumb, -1) : thumb, sign), bent };
}

/**
 * Рука держит рукоять. Пальцы продолжают предплечье, насколько позволяет рукоять, поэтому запястье
 * почти не гнётся. Запястье и пальцы зависят друг от друга, поэтому подбираем их по шагам.
 */
function gripHandle(arm: GripArm, task: ArmTask): PlacedArm {
  const { sign, at, way, reachTo, shoulder, slot } = task;
  const thumb = way(arm.thumb);
  const grip = at(arm.grip);
  const bend = (fingers: Vector) =>
    reachTo(subtract(grip, turn(palmRotation(fingers, thumb, sign), slot)));
  let bent = bend(across(subtract(grip, shoulder), thumb));
  for (let attempt = 1; attempt < 8; attempt++) bent = bend(across(bent.second, thumb));
  return { palm: palmRotation(across(bent.second, thumb), thumb, sign), bent };
}

/** Кости, на которых в правой ладони лежат инструменты. */
export type Seats = Record<HeldArm["held"], JointBone>;

function placeArm(arm: Arm, task: ArmTask, seats: Seats): PlacedArm {
  if ("held" in arm) return holdTool(arm, task, seats[arm.held]);
  return "wrist" in arm ? placePalm(arm, task) : gripHandle(arm, task);
}

/** Переводит точки и направления руки в мир. `restOf` говорит, где кость у стоящего гнома. */
function spaceOf({ on }: Arm, puppet: Puppet, restOf: (name: string) => Place) {
  if (!on) return { at: (point: Vector) => point, way: toUnit };
  const now = puppet.placeOf(on);
  // У предмета в руках точки отсчитаны от него самого, а у тела от пола под стоящим гномом.
  const fromBone = (point: Vector) => (on === "hold" ? point : subtract(point, restOf(on).place));
  return {
    at: (point: Vector) => add(now.place, turn(now.rotation, fromBone(point))),
    way: (direction: Vector) => toUnit(turn(now.rotation, direction)),
  };
}

/** Угол от -180 до 180 градусов. */
const shortestTurn = (angle: number) => ((angle + 3 * PI) % (2 * PI)) - PI;
/** Какую часть скручивания берёт на себя предплечье. */
const forearmTwist = 0.6;

/** Где стоят кости у стоящего гнома и на каких костях лежат инструменты. */
type ArmSetting = { seats: Seats; restOf: (name: string) => Place };

/** Ставит руку. Отдаёт, сколько ей не хватило до цели. */
export function moveArm(
  puppet: Puppet,
  { suffix, sign }: Side,
  arm: Arm,
  { seats, restOf }: ArmSetting,
): number {
  const { boneOf, placeOf } = puppet;
  const names = {
    upper: `upperarm.${suffix}`,
    lower: `lowerarm.${suffix}`,
    wrist: `wrist.${suffix}`,
    hand: `hand.${suffix}`,
  };
  const chest = placeOf("chest");
  const shoulder = add(chest.place, turn(chest.rotation, boneOf(names.upper).place));
  const wrist = boneOf(names.wrist);
  const forearm = add(wrist.place, turn(wrist.rotation, boneOf(names.hand).place));
  const lengths: [number, number] = [length(boneOf(names.lower).place), length(forearm)];
  const { at, way } = spaceOf(arm, puppet, restOf);
  const elbow = way(arm.elbow ?? [sign * 0.8, -0.75, -0.35]);
  const { palm, bent } = placeArm(
    arm,
    {
      sign,
      at,
      way,
      shoulder,
      reachTo: (target) => reach([shoulder, target], lengths, elbow),
      slot: boneOf(`handslot.${suffix}`).place,
    },
    seats,
  );

  puppet.aim(names.upper, [0, 1, 0], bent.first);
  const straight = puppet.aim(names.lower, forearm, bent.second);
  puppet.follow(names.wrist);
  // Скручивание делят предплечье и кисть, иначе запястье сминается.
  const handNow = combine(placeOf(names.wrist).rotation, boneOf(names.hand).rotation);
  const [x, y, z, w] = combine(palm, reverse(handNow));
  const twist = shortestTurn(2 * atan2(dot([x, y, z], bent.second), w)) * forearmTwist;
  puppet.rotate(names.lower, combine(around(bent.second, twist), straight));
  puppet.follow(names.wrist);
  puppet.rotate(names.hand, palm);
  return bent.short;
}

/** Где стоят кости в обеих готовых позах и на какую долю нога стоит так, как в обычной стойке. */
type LegSetting = {
  standing: number;
  restOf: (name: string) => Place;
  standOf: (name: string) => Place;
};

/**
 * Ставит ногу: стопа стоит, где сказано, а колено находится само. Отдаёт, сколько ноге не хватило до
 * цели.
 */
export function moveLeg(
  puppet: Puppet,
  { suffix, sign }: Side,
  foot: Foot,
  { standing, restOf, standOf }: LegSetting,
): number {
  const { boneOf, placeOf } = puppet;
  const names = {
    upper: `upperleg.${suffix}`,
    lower: `lowerleg.${suffix}`,
    foot: `foot.${suffix}`,
  };
  const hips = placeOf("hips");
  const joint = add(hips.place, turn(hips.rotation, boneOf(names.upper).place));
  const wanted: Place = {
    place: foot.place,
    rotation: combine(rotationOf(foot.rotation), restOf(names.foot).rotation),
  };
  const placed = blendPlaces(wanted, standOf(names.foot), standing);
  const shin = boneOf(names.lower).place;
  const ankle = boneOf(names.foot).place;
  const thighWay = subtract(standOf(names.lower).place, standOf(names.upper).place);
  const kneeWay = mixVectors(foot.knee ?? [sign * 0.25, 0, 1], thighWay, standing);
  const bent = reach([joint, placed.place], [length(shin), length(ankle)], kneeWay);
  puppet.aim(names.upper, shin, bent.first);
  puppet.aim(names.lower, ankle, bent.second);
  puppet.rotate(names.foot, placed.rotation);
  return bent.short;
}
