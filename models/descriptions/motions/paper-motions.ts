import { step } from "../../build/geometry/numbers.ts";
import { scale, subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { toUnit } from "../../build/skeleton/rotations.ts";
import { type Keyframe, levelAt, pointAt, wave } from "./keyframes.ts";
import type { Arm, Script, Shot } from "./shot.ts";
import { ANKLE_ON_FLOOR, onBelt, type Room, STANDING } from "./stances.ts";
import { FRONT } from "./workplace.ts";

// Движения с карточкой, планшетом и свитком.

/** Берёт карточку с доски: тянется на носках, снимает и рассматривает. */
function takeShot({ far }: Room, share: number): Shot {
  const up = levelAt(share, [0.06, 0], [0.34, 1], [0.48, 1], [0.68, 0]);
  const atEyes: Vector = [-0.14 - far, 0.95, 0.56 + far * 0.1];
  const foot = (side: number, z: number) => ({
    place: [side * 0.17, ANKLE_ON_FLOOR + 0.06 * up, z] satisfies Vector,
    rotation: [24 * up, side * 8, 0] satisfies Vector,
  });
  return {
    hips: [0, -0.03 + 0.05 * up, 0.02 * up],
    body: [4 - 7 * up, -6 * up, 0],
    head: pointAt(
      share,
      [0.06, [2, 0, 0]],
      [0.3, [-20, -6 + far * 140, -far * 60]],
      [0.48, [-18, -6 + far * 140, -far * 60]],
      [0.7, [23, -3, 4]],
      [0.94, [23, -3, 4]],
    ),
    feet: { l: foot(1, -0.02), r: foot(-1, -0.04) },
    right: {
      grip: pointAt(
        share,
        [0.06, [-0.3, 0.98, 0.28]],
        [0.2, [-0.42, 1.36, 0.44]],
        [0.34, [-0.34, 1.74, 0.34]],
        [0.48, [-0.34, 1.72, 0.36]],
        [0.72, atEyes],
        [0.94, atEyes],
      ),
      thumb: pointAt(
        share,
        [0.06, [0.2, 0.6, 0.8]],
        [0.34, [0.1, 1, 0.15]],
        [0.48, [0.1, 1, 0.1]],
        [0.72, [0.24, 0.8, 0.42]],
        [0.94, [0.24, 0.8, 0.42]],
      ),
    },
    left: onBelt(1),
  };
}

/** Сколько от пальцев до острия карандаша. */
const PENCIL = 0.115;
/** Где на листе квадратики для галочек: место поперёк листа и высота трёх строк. */
const BOX = 0.112;
const [firstLine, secondLine, thirdLine] = [0.136, 0.073, 0.01];
/** На столько карандаш поднят над листом между галочками. */
const ABOVE_SHEET = 0.035;

const lineFrames: Keyframe<number>[] = [
  [0.13, firstLine],
  [0.2, secondLine],
  [0.3, secondLine],
  [0.37, thirdLine],
  [0.84, thirdLine],
  [1, firstLine],
];

/** Галочка: на сколько остриё ушло от середины квадратика влево и вверх и насколько поднято над листом. */
const tickFrames = [0.07, 0.23, 0.4].flatMap((start): Keyframe<Vector>[] => [
  [start - 0.025, [0.018, 0.004, ABOVE_SHEET]],
  [start, [0.016, 0, 0]],
  [start + 0.022, [0.002, -0.016, 0]],
  [start + 0.075, [-0.024, 0.024, 0]],
  [start + 0.1, [-0.03, 0.03, ABOVE_SHEET]],
]);

/**
 * Судья ставит отметки в списке, потом смотрит на работу справа от себя. Доска лежит на левой руке, а
 * правая пишет на ней. Карандаш обводит галочки, нарисованные на листе: коротко вниз, потом длиннее
 * вверх. Ведут его пальцы, поэтому сама ладонь почти стоит.
 */
function judgeShot({ far, bust }: Room, share: number): Shot {
  const look = levelAt(share, [0, 0], [0.5, 0], [0.58, 1], [0.88, 1], [0.96, 0]);
  const [x, y, off] = pointAt(share, ...tickFrames);
  const point = toUnit([0.5 + x * 3, 0.25 + y * 3, 0.83]);
  const tip: Vector = [
    BOX + x - look * (0.1 + far * 0.6),
    levelAt(share, ...lineFrames) + y + look * 0.03,
    -0.004 - off - look * (0.05 - far * 0.3),
  ];
  return {
    body: [5 - look * 2, -(7 + far * 80) * look + 2, 0],
    head: pointAt(
      share,
      [0, [21, 4, 3]],
      [0.2, [22, 4, 3]],
      [0.5, [24, 4, 3]],
      [0.58, [8, -38 + far * 130, -3]],
      [0.72, [13, -34 + far * 130, 4]],
      [0.88, [8, -38 + far * 130, -3]],
      [0.96, [21, 4, 3]],
    ),
    feet: STANDING,
    hold: { place: [0.04 - far * 0.8, 0.97, 0.56 + far * 0.7 + bust], rotation: [54, 3, -3] },
    left: { on: "hold", grip: [0.175, -0.05, 0.0], thumb: [0, 1, 0], elbow: [0.9, -0.7, -0.2] },
    right: {
      on: "hold",
      held: "pen",
      grip: subtract(tip, scale(point, PENCIL)),
      point,
      thumb: [0.75, 0.35, -0.55],
      elbow: [-0.8, -0.9, -0.1],
    },
  };
}

/** Половина ширины развёрнутого свитка и свёрнутого. */
const OPEN_SCROLL = 0.27;
const ROLLED_SCROLL = 0.016;

/** Насколько свиток развёрнут: 0 это свёрнут, 1 раскрыт. */
const openAt = (share: number) => step(0.07, 0.2, share) * (1 - step(0.82, 0.94, share));

/**
 * Сверяется со свитком: берёт его за два края, разворачивает, читает, поднимает глаза на работу,
 * дочитывает и сворачивает. Пока свиток свёрнут, один кулак держит его снизу, а другой сверху.
 */
function consultShot({ far }: Room, share: number): Shot {
  const open = openAt(share);
  const aside = ROLLED_SCROLL + (OPEN_SCROLL - ROLLED_SCROLL) * open;
  const scan =
    open *
    levelAt(
      share,
      [0.2, 9],
      [0.29, -9, 1],
      [0.33, 9],
      [0.42, -9, 1],
      [0.6, 9],
      [0.68, -9, 1],
      [0.72, 0],
      [1, 0],
    );
  const up = levelAt(
    share,
    [0, 0.5],
    [0.12, 0],
    [0.44, 0],
    [0.49, 1],
    [0.55, 1],
    [0.6, 0],
    [0.86, 0],
    [1, 0.5],
  );
  const nod = levelAt(share, [0.7, 0], [0.74, 1], [0.78, 0], [0.82, 1], [0.86, 0]);
  const grip = (side: number): Arm => ({
    on: "hold",
    grip: [side * aside, side * 0.125 * (1 - open) - 0.07 * open, 0],
    thumb: [side * 0.12 * open, 1, 0],
    elbow: [side * 0.9, -0.7, -0.2],
  });
  return {
    body: [-3 + 2 * nod, scan * 0.12 - up * 3, 0],
    head: [24 - up * 20 + nod * 7, scan - up * 10, up * 3],
    hips: [0, -0.03, -0.03 - far * 0.4],
    feet: STANDING,
    hold: {
      place: [0, 1.0 + 0.03 * open + 0.005 * wave(share, 3), FRONT - 0.27 + far * 0.3],
      rotation: [20 + 28 * open, scan * 0.1, (1 - open) * 12],
    },
    left: grip(1),
    right: grip(-1),
  };
}

/** Стоит со свитком: правая рука держит его перед собой, как жезл, а левая упёрлась в пояс. */
function keepShot({ far, bust }: Room, share: number): Shot {
  const breath = wave(share, 2);
  const turned = levelAt(share, [0, -8], [0.35, -8], [0.48, 14], [0.82, 14], [0.95, -8]);
  return {
    hips: [0.015, -0.03, 0],
    body: [-1 + 0.6 * breath, turned * 0.2, 0],
    head: [2 + breath, turned, 2],
    feet: STANDING,
    right: {
      on: "chest",
      grip: [-0.235 - far * 0.35, 1.03 + 0.006 * breath, 0.34 + far * 0.8 + bust],
      thumb: [-0.42, 0.88, 0.16],
      elbow: [-0.9, -0.75, -0.15],
    },
    left: onBelt(1),
  };
}

export const paperScripts = (room: Room): Script[] => [
  { name: "Take", seconds: 1.7, shot: (share) => takeShot(room, share) },
  { name: "Judge", seconds: 5, shot: (share) => judgeShot(room, share) },
  { name: "Consult", seconds: 6.4, shot: (share) => consultShot(room, share) },
  { name: "Keep", seconds: 5, shot: (share) => keepShot(room, share) },
];
