import type { Vector } from "../../build/model-description.ts";
import { around, combine, degree, type Rotation } from "../../build/skeleton/rotations.ts";
import { levelAt, pointAt, wave } from "./keyframes.ts";
import type { Arm, Script, Shot } from "./shot.ts";
import type { GnomeMotion, RoundedTrack } from "./skeleton-parts.ts";
import { ON_FLOOR, type Room } from "./stances.ts";
import { SEAT } from "./workplace.ts";

/** Между делами: гном сидит у своего куба и ждёт проверку. */
function waitShot(share: number): Shot {
  const onKnee = (side: number): Arm => ({
    wrist: [side * 0.35, 0.475 + 0.006 * wave(share), 0.3],
    fingers: [side * 0.15, -0.55, 0.8],
    back: [side * 0.1, 0.85, 0.5],
    elbow: [side, -0.3, -0.3],
  });
  const turned = levelAt(share, [0, -10], [0.4, -10], [0.55, 12], [0.85, 12], [1, -10]);
  return {
    hips: [0, -SEAT, 0],
    body: [4 + 1.5 * wave(share), 2 * wave(share, 1, 0.2), 0],
    head: [8 + 2 * wave(share, 1, 0.1), turned, 3],
    feet: ON_FLOOR,
    left: onKnee(1),
    right: onKnee(-1),
  };
}

export const waitScript: Script = { name: "Idle_Floor", seconds: 4, shot: waitShot };

/** Отдыхает на диване: откинулся на спинку, ноги вытянул, руки на животе и немного клюёт носом. */
function restShot({ far }: Room, share: number): Shot {
  const breath = wave(share, 2);
  const doze = levelAt(share, [0, 0], [0.35, 0], [0.5, 1], [0.6, 1], [0.66, 0]);
  const toe = 8 * wave(share, 3);
  const [lean, aside, roll] = pointAt(
    share,
    [0, [-8, 10, 4]],
    [0.3, [-6, -8, -3]],
    [0.5, [10, -4, -6]],
    [0.6, [12, -4, -7]],
    [0.66, [-10, 0, 0]],
    [1, [-8, 10, 4]],
  );
  const onBelly = (side: number): Arm => ({
    on: "spine",
    wrist: [side * 0.16, 1.0 - side * 0.035, 0.27 + far * 1.15 + 0.008 * breath],
    fingers: [-side * 0.95, -0.12, 0.12],
    back: [0, 0.3, 1],
    elbow: [side, -0.6, -0.1],
  });
  const foot = (side: number) => ({
    place: [side * 0.19, 0.24, 0.61] satisfies Vector,
    rotation: [-72 + side * toe, side * 16, 0] satisfies Vector,
    knee: [side * 0.2, 1, 0] satisfies Vector,
  });
  return {
    hips: [0, -SEAT - 0.04, 0],
    body: [-23 + breath, 0, 0],
    head: [lean - doze, aside, roll],
    feet: { l: foot(1), r: foot(-1) },
    left: onBelly(1),
    right: onBelly(-1),
  };
}

export const restScript = (room: Room): Script => ({
  name: "Rest",
  seconds: 7,
  shot: (share) => restShot(room, share),
});

const lowerHips = 0.155;
const headTilt = around([0, 0, 1], 9 * degree);

function fitSleep(track: RoundedTrack): RoundedTrack {
  const v = Float32Array.from(track.values);
  if (track.name === "hips" && track.path === "translation") {
    for (let at = 1; at < v.length; at += 3) v[at] = (v[at] as number) - lowerHips;
  }
  if (track.name === "head" && track.path === "rotation") {
    for (let at = 0; at < v.length; at += 4) {
      v.set(combine([...v.slice(at, at + 4)] as Rotation, headTilt), at);
    }
  }
  return { ...track, values: v };
}

/**
 * Спит на боку. Движение взято у KayKit, но голова у гнома большая, и на ней он висел бы над полом.
 * Поэтому таз опущен, а голова наклонена к верхнему плечу.
 */
export const sleepMotion = (lying: GnomeMotion): GnomeMotion => ({
  name: "Sleep",
  tracks: lying.tracks.map(fitSleep),
});
