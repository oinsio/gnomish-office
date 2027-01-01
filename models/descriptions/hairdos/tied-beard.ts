import { curve } from "../../build/geometry/curve.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { add, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { RING, upperEdge } from "../gnomes/beard-shapes.ts";
import { NECK } from "../gnomes/knots.ts";
import {
  type BeardTools,
  grow,
  leaveSkin,
  onBeard,
  type Whisker,
  whiskerWidth,
} from "./beard-locks.ts";
import { pointed } from "./widths.ts";

const { abs, cos, min, PI, sin } = Math;

const white = { white: true, fixed: true };
const [, ringY, ringZ] = RING.at;

/** Короткая прядь с острым кончиком. */
const sharp = pointed({ start: 0.2, widest: 0.35, bend: 1.3, tip: 1.1 });

/** Длинная прядь: у кожи узкая и сходится к кольцу. */
const gathered = (share: number) =>
  share < 0.2 ? mix(0.18, 1, sin(((share / 0.2) * PI) / 2)) : mix(1, 0.42, step(0.5, 0.97, share));

/** Ряд длинных прядей: сколько их и насколько они светлые. Верхний ряд стоит первым. */
const rows = [
  { count: 27, shade: 1.06 },
  { count: 25, shade: 1 },
  { count: 21, shade: 0.94 },
  { count: 15, shade: 0.9 },
];

/** Где на этой высоте середина бороды: книзу она уходит вперёд, к кольцу. */
const axisAt = (y: number) => mix(0, ringZ, clamp((NECK + 0.1 - y) / (NECK + 0.1 - ringY)) ** 1.25);

/** Куда смотрит лицевая сторона длинной пряди. */
const outward = (point: Vector): Vector =>
  unit(
    subtract(point, [
      0,
      min(point[1], NECK - 0.04),
      mix(0.1, ringZ, step(NECK - 0.06, ringY, point[1])),
    ]),
  );

/**
 * Длинные пряди идут от щёк и подбородка вниз и сходятся в кольце. Верхние ряды лежат поверх нижних,
 * поэтому начинаем с нижнего.
 */
function combIntoRing({ strands: { lay, pick }, beard }: BeardTools) {
  const surface = onBeard(beard, axisAt);
  for (const [row, { count, shade }] of [...rows.entries()].reverse()) {
    for (let index = 0; index < count; index++) {
      const angle = (((index + 0.5 + (row % 2) * 0.4) / count) * 2 - 1) * 1.62 + pick(-0.04, 0.04);
      const top = upperEdge.tied(abs(angle)) - row * 0.042 + pick(-0.012, 0.012);
      const bend = pick(-0.1, 0.1);
      const puff = pick(0.018, 0.04) * (1 - row * 0.18);
      const lift = 0.026 - 0.006 * row;
      if (top < ringY + 0.06) continue;
      const points = Array.from({ length: 9 }, (_, knot): Vector => {
        const share = knot / 8;
        const place = surface(
          angle * mix(1, 0.92, share) + bend * sin(PI * share),
          mix(top, ringY, share ** 0.92),
        );
        const height =
          mix(lift, 0.014, share) * step(-0.06, 0.2, share) +
          puff * sin(PI * min(1, share * 1.05)) * (1 - share * 0.55);
        return place.out(0, 0, height);
      });
      lay({
        path: curve(points),
        facing: outward,
        width: pick(0.034, 0.046),
        thickness: 0.026,
        ...white,
        segments: 12,
        shade: shade * pick(0.9, 1.08),
        root: 0.55,
        twist: pick(-0.3, 0.3),
        shape: gathered,
      });
    }
  }
}

/** На скулах и у ушей короткие пряди выбиваются наружу. */
function ruffleCheek({ strands: { lay, pick }, beard }: BeardTools, side: number) {
  const surface = onBeard(beard, axisAt);
  for (let index = 0; index < 17; index++) {
    const angle = mix(0.75, 1.68, (index + pick(0, 0.8)) / 17);
    const place = surface(side * angle, upperEdge.tied(angle) + pick(-0.09, 0.015));
    const normal = place.direct(0, 0, 1);
    const way = unit([side * pick(0.05, 0.4), -1, pick(-0.35, 0.1)]);
    const length = pick(0.1, 0.17);
    const flyaway = pick(0.02, 0.06);
    const bend = pick(-0.03, 0.03);
    const path = grow({
      root: place.out(0, 0, 0.002),
      way,
      length,
      normal,
      lift: (t) => leaveSkin(t) + 0.02 * sin(PI * t) + flyaway * t * t,
      drift: (t) => [bend * t * t, 0, 0],
    });
    lay({
      path,
      facing: () => normal,
      width: pick(0.02, 0.036),
      thickness: 0.02,
      ...white,
      segments: 7,
      shade: pick(0.94, 1.1),
      root: 0.6,
      twist: pick(-0.4, 0.4),
      shape: sharp,
    });
  }
}

const tail = {
  way: unit([0, -1, 0.1]),
  root: add(RING.at, scale(RING.axis, -0.022)),
  length: 0.215,
};

/** Толщина хвостика: у кольца он узкий, посередине пышный, книзу острый. */
const tailGirth = (share: number) =>
  share < 0.4
    ? mix(0.026, 0.064, sin(((share / 0.4) * PI) / 2))
    : mix(0.064, 0.016, step(0.4, 1.05, share));

/** Точка хвостика. `depth` говорит, насколько она далеко от его оси: 1 на поверхности. */
function inTail(share: number, angle: number, depth: number): Vector {
  const middle = add(add(tail.root, scale(tail.way, tail.length * share)), [
    0.03 * share * share,
    0,
    0,
  ]);
  const girth = tailGirth(share);
  return add(middle, [sin(angle) * girth * depth, 0, cos(angle) * girth * depth * 0.62]);
}

/** Слои хвостика от середины наружу. */
const tailLayers = [
  { count: 9, depth: 0.35, width: 0.026, shade: 0.8 },
  { count: 15, depth: 0.75, width: 0.026, shade: 0.93 },
  { count: 19, depth: 1, width: 0.022, shade: 1.05 },
];

/** Хвостик под кольцом. */
function hangTail({ strands: { lay, pick } }: BeardTools) {
  for (const { count, depth, width, shade } of tailLayers) {
    for (let index = 0; index < count; index++) {
      const angle = ((index + pick(0, 0.7)) / count) * 2 * PI;
      const end = pick(0.74, 1.08);
      const turn = pick(-0.5, 0.5);
      const flare = pick(-0.012, 0.03);
      const path = (t: number) =>
        add(
          inTail(t * end, angle + turn * t, depth),
          scale([sin(angle), 0, cos(angle) * 0.6], flare * t * t),
        );
      lay({
        path,
        facing: () => [sin(angle), 0, cos(angle)],
        width: width * pick(0.8, 1.2),
        thickness: 0.018,
        ...white,
        segments: 9,
        shade: shade * pick(0.92, 1.08),
        root: 0.55,
        twist: pick(-0.3, 0.3),
        shape: sharp,
      });
    }
  }
}

const whiskers: Whisker[] = [
  {
    points: [
      [0.004, 0.1, 0.352],
      [0.06, 0.1, 0.358],
      [0.122, 0.08, 0.345],
      [0.183, 0.062, 0.312],
      [0.238, 0.078, 0.286],
      [0.272, 0.128, 0.284],
      [0.282, 0.172, 0.296],
    ],
    width: 0.038,
    thickness: 0.036,
    shade: 1.06,
  },
  {
    points: [
      [0.01, 0.114, 0.352],
      [0.065, 0.12, 0.35],
      [0.13, 0.102, 0.332],
      [0.19, 0.086, 0.3],
      [0.24, 0.104, 0.278],
    ],
    width: 0.026,
    thickness: 0.026,
    shade: 1.12,
  },
  {
    points: [
      [0.012, 0.088, 0.352],
      [0.06, 0.08, 0.358],
      [0.115, 0.056, 0.345],
      [0.165, 0.04, 0.32],
      [0.205, 0.045, 0.3],
    ],
    width: 0.022,
    thickness: 0.024,
    shade: 1,
  },
];

/** Пряди седой бороды, собранной в кольцо. */
export function combTied(tools: BeardTools) {
  combIntoRing(tools);
  for (const side of [-1, 1]) ruffleCheek(tools, side);
  hangTail(tools);
  for (const side of [-1, 1]) {
    for (const { points, ...look } of whiskers) {
      tools.layMoustache(side, points, { ...look, white: true, shape: whiskerWidth });
    }
  }
}
