import { levelAt, pointAt, wave } from "./keyframes.ts";
import type { Arm, Foot, Script, Shot } from "./shot.ts";
import { ANKLE_ON_FLOOR, onBelt, type Room, STANDING } from "./stances.ts";

const { abs, max } = Math;

/** Думает: кулак у подбородка, вторая рука поддерживает локоть. */
function thinkShot({ far, bust }: Room, share: number): Shot {
  const head = pointAt(
    share,
    [0, [2, -12, 8]],
    [0.4, [-6, -14, 9]],
    [0.52, [4, 13, -4]],
    [0.86, [-4, 14, -6]],
    [1, [2, -12, 8]],
  );
  /** Притопывает носком, пока смотрит в сторону. */
  const tap = max(0, wave(share, 4)) * (share < 0.5 ? 1 : 0);
  return {
    hips: [-0.03, -0.035, 0],
    body: [1, head[1] * 0.25, 2],
    head,
    feet: {
      l: { place: [0.19, ANKLE_ON_FLOOR, 0.05], rotation: [0, 18, 0] },
      r: { place: [-0.17, ANKLE_ON_FLOOR, -0.03], rotation: [-14 * tap, -12, 0] },
    },
    right: {
      on: "chest",
      wrist: [-0.13 - far * 0.3, 1.235 + 0.008 * wave(share, 2), 0.35 + far * 1.3],
      fingers: [0.45, 0.85, -0.1],
      back: [-0.35, 0.1, 0.95],
      elbow: [-0.5, -1, 0.1],
    },
    left: {
      on: "chest",
      wrist: [-0.02 + bust * 0.4, 1.06 - bust * 0.8, 0.29 + far + bust * 1.4],
      fingers: [-1, 0.12, 0.05],
      back: [0, 0.15, 1],
      elbow: [0.8 + bust * 4, -0.7 + bust * 6, 0.1 - bust * 4],
    },
  };
}

/** Зовёт: машет раскрытой ладонью над головой. */
function callShot({ far }: Room, share: number): Shot {
  const swing = wave(share, 2);
  return {
    hips: [0.02, -0.03 + 0.02 * abs(wave(share, 1)), 0],
    body: [-2, -5, 4 + 1.5 * swing],
    head: [-5, -4 + far * 80, -5 - far * 50 + 2 * wave(share, 2, 0.1)],
    feet: STANDING,
    right: {
      wrist: [-0.45 - far * 0.2 - 0.07 * swing, 1.67 - far * 0.5, 0.25 + far * 0.3],
      fingers: [-0.42 * swing - 0.05, 1, 0.08],
      back: [0, 0.05, -1],
      elbow: [-1, -0.35, 0.2],
    },
    left: onBelt(1),
  };
}

/** Одобряет: большой палец вверх и два кивка. */
function approveShot(share: number): Shot {
  const nod = max(0, wave(share, 2, 0.05));
  const pump = levelAt(
    share,
    [0, 0],
    [0.14, 1],
    [0.3, 0.2],
    [0.5, 0.5],
    [0.64, 1],
    [0.8, 0.2],
    [1, 0],
  );
  return {
    hips: [0, -0.03 - 0.012 * nod, 0],
    body: [2 + 3 * nod, 6, 0],
    head: [1 + 15 * nod, 3, -5],
    feet: STANDING,
    right: {
      wrist: [-0.36, 1.2 + 0.05 * pump, 0.36 + 0.04 * pump],
      fingers: [0.25, 0.02, 1],
      thumb: [0.05, 1, -0.05],
      elbow: [-0.6, -1, -0.2],
    },
    left: onBelt(1),
  };
}

/** Отказывает: мотает головой, а ладони перед собой говорят «нет». */
function refuseShot({ far }: Room, share: number): Shot {
  const swing = wave(share, 2, 0.05);
  const aside = 0.21 + far * 0.6 - 0.13 * swing;
  const palm = (side: number): Arm => ({
    wrist: [side * aside, 1.16, 0.4 + far * 0.6 + side * 0.055],
    fingers: [-side * 0.35 * swing, 1, 0.12],
    back: [0, 0.1, -1],
    elbow: [side, -0.8, 0],
  });
  return {
    body: [-4, -3 * wave(share), 0],
    head: [4, 24 * wave(share), 0],
    feet: STANDING,
    left: palm(1),
    right: palm(-1),
  };
}

/** Радуется: подпрыгивает и вскидывает руки. */
function cheerShot(share: number): Shot {
  const height = levelAt(
    share,
    [0, -0.16],
    [0.2, 0.03],
    [0.45, 0.3, 0.5],
    [0.7, 0.0, 2],
    [0.82, -0.12],
    [1, -0.16],
  );
  const air = max(0, height);
  const up = levelAt(share, [0, 0], [0.3, 1], [0.65, 1], [1, 0]);
  const arm = (side: number): Arm => ({
    wrist: [side * (0.4 + 0.08 * up), 1.44 + 0.27 * up + air, 0.2],
    fingers: [side * (0.45 - 0.2 * up), 1, 0.1],
    back: [0, 0.1, -1],
    elbow: [side, -0.3, 0.1],
  });
  const foot = (side: number): Foot => ({
    place: [side * (0.17 + air * 0.35), ANKLE_ON_FLOOR + air * 1.05, -0.02 - air * 0.3],
    rotation: [air * 110, side * 10, 0],
  });
  return {
    hips: [0, height, 0],
    body: [levelAt(share, [0, 12], [0.3, -4], [0.65, -3], [1, 12]), 0, 0],
    head: [-6 - 6 * up, 5 * wave(share), 4 * wave(share)],
    feet: { l: foot(1), r: foot(-1) },
    left: arm(1),
    right: arm(-1),
  };
}

export const gestureScripts = (room: Room): Script[] => [
  { name: "Think", seconds: 4.4, shot: (share) => thinkShot(room, share) },
  { name: "Call", seconds: 1.5, shot: (share) => callShot(room, share) },
  { name: "Approve", seconds: 1.6, shot: approveShot },
  { name: "Refuse", seconds: 1.3, shot: (share) => refuseShot(room, share) },
  { name: "Cheer", seconds: 0.95, shot: cheerShot },
];
