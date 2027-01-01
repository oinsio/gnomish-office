import { curve } from "../../build/geometry/curve.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import type { Vector } from "../../build/model-description.ts";
import { alongArc, BROAD, facingOfDraped } from "./directions.ts";
import { aroundHead, besideParting, type HeadMap } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import type { StrandLook } from "./strand-mesh.ts";
import { hanging, tapered } from "./widths.ts";

const { max, PI, sin } = Math;

// Углы считаем от лица к затылку, в градусах.

/** Здесь начинаются боковые пряди. */
export const FACE = 53;
/** Между этими углами торчит ухо. */
export const EAR = { from: 79, to: 124 };
/** У этого угла пряди расходятся вокруг уха: одни идут перед ним, другие за ним. */
export const SPLIT = 88;
export const BACK = 180;

/**
 * Длинные волосы разделены пробором чуть левее середины. Пробор слегка размыт, поэтому линия не
 * выглядит вычерченной.
 */
export const PARTING = 0.03;

/** Прядь с тупым концом. Такой конец ровняет край каре или прячется за ухо. */
export const blunt = tapered({ start: 0.8, grownAt: 0.12, thinsFrom: 0.92, end: 0.4 });

export type HangingStrand = StrandLook & {
  /** 1 слева и -1 справа. */
  side: number;
  /** Под каким углом прядь уходит с макушки: от `FACE` у лица до 180 на затылке. */
  angle: number;
  /** Высота над кожей. */
  height: number;
  /** Сколько прядь свисает ниже самого широкого места головы. */
  length: number;
};

/** Как свисает прядь: сдвиги вбок и вперёд на пяти равных отрезках пути вниз. */
type Fall = {
  shifts: [aside: number, forward: number][];
  /** Во сколько раз слабее прядь отходит в сторону и во сколько раз слабее отлетает её кончик. */
  aside: number;
  flickAside: number;
  flickForward: number;
};

/** У лица волосы ложатся на грудь перед плечом, а у уха висят отвесно. Концы подвёрнуты к груди. */
const fallInFront = (toEar: number): Fall => ({
  shifts: [
    [0.014, 0],
    [0.024, 0.01],
    [mix(0.01, 0.018, toEar), mix(0.02, 0.036, toEar)],
    [mix(-0.022, -0.01, toEar), mix(0.03, 0.07, toEar)],
    [mix(-0.07, -0.05, toEar), mix(0.02, 0.086, toEar)],
  ],
  aside: 1,
  flickAside: 1,
  flickForward: 0.5,
});

const fallBehind = (toBack: number): Fall => ({
  shifts: [
    [0.012, -0.01],
    [0.008, -0.014],
    [-0.01, 0.004],
    [-0.026, 0.018],
    [-0.036, 0.002],
  ],
  aside: 1 - toBack,
  flickAside: 1 - toBack * 0.6,
  flickForward: -1,
});

/** Угол, под которым прядь огибает голову, и то, как она свисает. Прядь за ухом не свисает. */
function findWay(angle: number): { angle: number; fall: Fall | null } {
  const [earFrom, earTo] = [EAR.from + 3, EAR.to - 6];
  if (angle < SPLIT) {
    const turned = mix(FACE, earFrom, clamp((angle - FACE) / (SPLIT - FACE)));
    return { angle: turned, fall: fallInFront((turned - FACE) / (earFrom - FACE)) };
  }
  if (angle < earTo) {
    const turned = mix(EAR.from + 4, earTo, (angle - SPLIT) / (earTo - SPLIT));
    return { angle: turned, fall: null };
  }
  return { angle, fall: fallBehind(clamp((angle - EAR.to) / (BACK - EAR.to))) };
}

/** Случайные изгибы пряди. */
type Bends = { bow: number; drift: number; flick: number };

/** Откуда прядь свисает и насколько низко. */
type Start = { from: Vector; side: number; drop: number };

/** Часть пути, которая свисает ниже головы. */
function hangDown({ from, side, drop }: Start, fall: Fall, { bow, drift, flick }: Bends) {
  return fall.shifts.map(([x, z], index): Vector => {
    const t = (index + 1) / fall.shifts.length;
    return [
      from[0] +
        side * x * fall.aside +
        bow * sin(PI * t * 1.4) +
        drift * t * t +
        side * flick * t ** 4 * fall.flickAside,
      from[1] - drop * t + max(0, flick) * 0.5 * t ** 5,
      from[2] + z + drift * 0.6 * t * t + fall.flickForward * flick * t ** 4,
    ];
  });
}

/** Прядь над ухом короткая: она прячется за него. */
const hideBehindEar = ([x, y, z]: Vector, side: number): Vector[] =>
  [0.35, 0.7, 1].map((t) => [x - side * 0.06 * t, y - 0.1 * t, z]);

const pointsOnHead = 10;

/** Отдаёт функцию, которая кладёт длинную прядь: сначала по голове, а потом вниз. */
export function createHanging({ lay, pick }: StrandLayer, { above }: HeadMap) {
  return ({ side, angle, height, length, ...look }: HangingStrand) => {
    const way = findWay(angle);
    const puff = pick(0.03, 0.046);
    const bends: Bends = {
      bow: pick(-0.014, 0.014),
      drift: pick(-0.016, 0.016),
      flick: pick(-0.02, 0.05),
    };
    const root = besideParting(side, mix(70, 122, step(35, 165, angle)), PARTING);
    const brow = aroundHead(side, way.angle);
    const points = Array.from({ length: pointsOnHead }, (_, index) => {
      const t = index / (pointsOnHead - 1);
      const swell = t < 0.5 ? sin(PI * t) ** 0.6 : mix(0.5, 1, sin(PI * t));
      return above(alongArc(root, brow, t), mix(0.016, height, step(0, 0.25, t)) + puff * swell);
    });
    const last = points.at(-1) as Vector;
    if (way.fall) {
      points.push(
        ...hangDown({ from: last, side, drop: length - (BROAD - last[1]) }, way.fall, bends),
      );
      lay({
        path: curve(points),
        facing: facingOfDraped,
        segments: 22,
        shape: hanging,
        root: 0.74,
        twist: pick(-0.2, 0.2),
        ...look,
      });
      return;
    }
    points.push(...hideBehindEar(last, side));
    lay({
      path: curve(points),
      facing: facingOfDraped,
      segments: 16,
      shape: blunt,
      root: 0.74,
      grain: (t) => t * 0.45,
      ...look,
    });
  };
}
