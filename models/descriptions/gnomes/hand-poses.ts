import { smin } from "../../build/geometry/blend.ts";
import { capsule } from "../../build/geometry/solids.ts";
import { add, scale } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { HOLDS, type Hold } from "./holds.ts";

/** Ладонь: пальцы от указательного до мизинца, большой палец и как далеко от тела она достаёт. */
export type HandPose = { fingers: Shape[]; thumb: Shape; reach: number };

/** Сустав: где он и какой толщины там палец. */
type Joint = [at: Vector, radius: number];

/** Палец: суставы от ладони к кончику. `softness` говорит, насколько плавно он сгибается. */
function finger(joints: Joint[], softness: number): Shape {
  const bones = joints.slice(1).map(([to, endRadius], index) => {
    const [from, radius] = joints[index] as Joint;
    return capsule(from, to, radius, endRadius);
  });
  return (x, y, z) => {
    // Больше любого расстояния внутри ладони.
    let distance = 9;
    for (const bone of bones) distance = smin(distance, bone(x, y, z), softness);
    return distance;
  };
}

const usualSoftness = 0.012;

/** Раскрытая ладонь: пальцы чуть расходятся. */
const openFingers = [
  { root: 0.061, size: 0.97, length: 0.15 },
  { root: 0.021, size: 1.04, length: 0.17 },
  { root: -0.02, size: 1, length: 0.158 },
  { root: -0.059, size: 0.88, length: 0.125 },
].map(({ root, size, length }) => {
  const tip = root * 1.55;
  return finger(
    [
      [[0.895, 0.004, root], 0.0265 * size],
      [[0.895 + length * 0.5, 0.002, (root + tip) / 2], 0.0255 * size],
      [[0.895 + length, -0.008, tip], 0.0225 * size],
    ],
    usualSoftness,
  );
});

/** Кулак. */
const bentFingers = [
  { side: 0.063, size: 0.97, root: 0.9 },
  { side: 0.022, size: 1.04, root: 0.9 + 0.006 },
  { side: -0.02, size: 1, root: 0.9 },
  { side: -0.06, size: 0.88, root: 0.9 },
].map(({ side, size, root }) =>
  finger(
    [
      [[root, 0.008, side], 0.0265 * size],
      [[0.952, -0.016 * size, side * 1.02], 0.0265 * size],
      [[0.948, -0.066 * size, side], 0.025 * size],
      [[0.9, -0.083 * size, side * 0.98], 0.0225 * size],
    ],
    usualSoftness,
  ),
);

/** Палец, который сужается на одну двадцатую в каждом суставе. */
const gripping = (radius: number, ...path: Vector[]) =>
  finger(
    path.map((at, index): Joint => [at, radius * (1 - index * 0.05)]),
    0.01,
  );

/** Где палец прижат к предмету: к большому пальцу, к тыльной стороне ладони и вдоль предмета. */
type Touch = { side: number; top: number; along: number };

/**
 * Точка на пальце, который прижат к предмету. `gap` это расстояние от оси предмета до середины
 * пальца.
 */
const pad = ({ at, along, side, top }: Hold, gap: number, touch: Touch): Vector =>
  add(
    at,
    add(scale(along, touch.along), add(scale(side, touch.side * gap), scale(top, touch.top * gap))),
  );

/**
 * Как ручку: указательный палец лежит сверху, большой прижимает сбоку, средний подпирает снизу, а
 * безымянный и мизинец подогнуты под ладонь.
 */
const writing: HandPose = {
  fingers: [
    gripping(
      0.0262,
      [0.9, 0.008, 0.061],
      [0.972, 0.026, 0.066],
      pad(HOLDS.pen, 0.044, { side: -0.2, top: 0.98, along: 0.004 }),
    ),
    gripping(
      0.027,
      [0.9, 0.008, 0.021],
      [0.99, 0, 0.024],
      pad(HOLDS.pen, 0.044, { side: -0.78, top: -0.62, along: 0.012 }),
    ),
    gripping(
      0.026,
      [0.9, 0.008, -0.02],
      [0.972, -0.02, -0.014],
      [0.955, -0.088, 0.004],
      [0.915, -0.092, 0],
    ),
    gripping(
      0.0235,
      [0.9, 0.006, -0.059],
      [0.955, -0.024, -0.05],
      [0.935, -0.084, -0.034],
      [0.9, -0.086, -0.03],
    ),
  ],
  thumb: gripping(
    0.032,
    [0.805, -0.012, 0.052],
    [0.882, -0.046, 0.124],
    pad(HOLDS.pen, 0.044, { side: 0.92, top: -0.4, along: -0.02 }),
  ),
  reach: 1.13,
};

/** Как отвёртку: пальцы обнимают рукоять наискосок, а большой вытянут вдоль неё к стержню. */
const turning: HandPose = {
  fingers: [
    gripping(
      0.0262,
      [0.9, 0.008, 0.061],
      [0.992, -0.004, 0.074],
      [1.012, -0.075, 0.088],
      [0.968, -0.126, 0.092],
    ),
    gripping(
      0.027,
      [0.9, 0.008, 0.021],
      [0.975, -0.014, 0.03],
      [0.978, -0.092, 0.04],
      [0.918, -0.13, 0.045],
    ),
    gripping(
      0.026,
      [0.9, 0.008, -0.02],
      [0.952, -0.03, -0.014],
      [0.932, -0.105, -0.004],
      [0.872, -0.13, 0.002],
    ),
    gripping(
      0.0235,
      [0.9, 0.004, -0.059],
      [0.932, -0.036, -0.05],
      [0.9, -0.1, -0.042],
      [0.845, -0.12, -0.036],
    ),
  ],
  thumb: gripping(
    0.032,
    [0.805, -0.012, 0.052],
    [0.868, -0.026, 0.108],
    pad(HOLDS.driver, 0.06, { side: 0.86, top: 0.5, along: 0.125 }),
  ),
  reach: 1.13,
};

/** Ладони по имени. Порядок задаёт и порядок кусков в модели. */
export const HAND_POSES: Record<"fist" | "open" | "thumb" | "write" | "turn", HandPose> = {
  fist: {
    fingers: bentFingers,
    thumb: finger(
      [
        [[0.805, -0.012, 0.052], 0.034],
        [[0.852, -0.034, 0.1], 0.029],
        [[0.905, -0.058, 0.088], 0.0245],
      ],
      usualSoftness,
    ),
    reach: 1.06,
  },
  open: {
    fingers: openFingers,
    thumb: finger(
      [
        [[0.8, -0.008, 0.052], 0.034],
        [[0.845, -0.014, 0.108], 0.029],
        [[0.9, -0.016, 0.146], 0.0235],
      ],
      usualSoftness,
    ),
    reach: 1.18,
  },
  thumb: {
    fingers: bentFingers,
    thumb: finger(
      [
        [[0.82, -0.006, 0.05], 0.036],
        [[0.842, -0.004, 0.115], 0.031],
        [[0.832, 0.008, 0.18], 0.026],
      ],
      usualSoftness,
    ),
    reach: 1.06,
  },
  write: writing,
  turn: turning,
};
