import { landOn } from "../../build/geometry/frame.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { add, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { upperEdge } from "../gnomes/beard-shapes.ts";
import { NECK } from "../gnomes/knots.ts";
import {
  type BeardTools,
  findOnBeard,
  grow,
  leaveSkin,
  type Whisker,
  whiskerWidth,
} from "./beard-locks.ts";
import { pointed } from "./widths.ts";

const { abs, min, PI, sin } = Math;

/** Прядь в виде язычка пламени. */
const flame = pointed({ start: 0.3, widest: 0.3, bend: 1.6, tip: 0.95 });

/**
 * Ряды прядей, верхний стоит первым: сколько в ряду прядей, как далеко к ушам он заходит, насколько
 * ниже края бороды растёт и насколько светлый.
 */
const rows = [
  { count: 25, reach: 1.62, below: 0, shade: 1.05 },
  { count: 24, reach: 1.6, below: 0.045, shade: 1 },
  { count: 21, reach: 1.45, below: 0.088, shade: 0.95 },
  { count: 17, reach: 1.2, below: 0.128, shade: 0.9 },
  { count: 11, reach: 0.8, below: 0.16, shade: 0.86 },
];

/**
 * Пряди короткие и лежат рядами от подбородка к ушам. На щеках кончики отлетают в стороны, а спереди
 * сходятся в острый клин.
 */
function combRows({ strands: { lay, pick }, beard }: BeardTools) {
  const findPlace = findOnBeard(beard, 0.03);
  for (const [row, { count, reach, below, shade }] of [...rows.entries()].reverse()) {
    for (let index = 0; index < count; index++) {
      const angle =
        (((index + 0.5 + (row % 2) * 0.45) / count) * 2 - 1) * reach + pick(-0.04, 0.04);
      const place = findPlace(angle, upperEdge.short(abs(angle)) - below + pick(-0.01, 0.01));
      if (!place) continue;
      const root = place.out(0, 0, 0);
      const normal = place.direct(0, 0, 1);
      const front = step(0.75, 0.15, abs(angle));
      const way = unit([
        sin(angle) * mix(0.42, 0.05, front) - root[0] * front * 2.2,
        -1,
        mix(-0.3, 0.22, front),
      ]);
      const length = mix(0.115, 0.15, front) * pick(0.85, 1.15);
      const flyaway = mix(0.06, 0.02, front) * pick(0.6, 1.3);
      const bend = pick(-0.03, 0.03);
      const path = grow({
        root,
        way,
        length,
        normal,
        lift: (t) => leaveSkin(t) + 0.022 * sin(PI * min(1, t * 1.1)) + flyaway * t * t,
        drift: (t) => [bend * t * t, 0.03 * (1 - front) * t ** 3, 0],
      });
      lay({
        path,
        facing: () => normal,
        width: pick(0.034, 0.05),
        thickness: 0.026,
        fixed: true,
        segments: 8,
        shade: shade * pick(0.9, 1.1),
        root: 0.62,
        twist: pick(-0.4, 0.4),
        shape: flame,
      });
    }
  }
}

const middle: Vector = [0, NECK + 0.2, 0];

/** Бакенбарды поднимаются перед ушами к волосам. */
function combSideburns({ strands: { lay, pick }, skull }: BeardTools, side: number) {
  for (let index = 0; index < 13; index++) {
    const share = index / 12;
    const aside = mix(0.275, 0.3, share) + pick(-0.012, 0.012);
    const height = NECK + mix(0.1, 0.37, share) + pick(-0.01, 0.01);
    const forward = mix(0.1, 0.05, share) + pick(-0.03, 0.04);
    const target: Vector = [side * aside, height, forward];
    const outside = add(middle, scale(unit(subtract(target, middle)), 0.7));
    const place = landOn(skull, outside, subtract(middle, target));
    const normal = place.direct(0, 0, 1);
    const path = grow({
      root: place.out(0, 0, 0.004),
      way: unit([side * 0.15, -1, pick(-0.75, -0.3)]),
      length: pick(0.08, 0.13),
      normal,
      lift: (t) => 0.01 + 0.015 * sin(PI * t) + 0.05 * t * t,
    });
    lay({
      path,
      facing: () => normal,
      width: pick(0.026, 0.04),
      thickness: 0.02,
      fixed: true,
      segments: 7,
      shade: pick(0.88, 1.05),
      root: 0.7,
      shape: flame,
    });
  }
}

const whiskers: Whisker[] = [
  {
    points: [
      [0.004, 0.092, 0.345],
      [0.055, 0.098, 0.35],
      [0.11, 0.098, 0.333],
      [0.16, 0.108, 0.306],
      [0.2, 0.13, 0.284],
      [0.222, 0.165, 0.276],
      [0.222, 0.196, 0.284],
    ],
    width: 0.033,
    thickness: 0.034,
    shade: 1.02,
  },
  {
    points: [
      [0.01, 0.108, 0.345],
      [0.055, 0.117, 0.342],
      [0.11, 0.117, 0.325],
      [0.155, 0.126, 0.3],
      [0.192, 0.146, 0.282],
    ],
    width: 0.023,
    thickness: 0.024,
    shade: 1.1,
  },
  {
    points: [
      [0.01, 0.08, 0.346],
      [0.045, 0.083, 0.348],
      [0.09, 0.08, 0.336],
      [0.135, 0.086, 0.314],
      [0.172, 0.1, 0.297],
    ],
    width: 0.02,
    thickness: 0.022,
    shade: 0.95,
  },
];

/** Пряди короткой бороды. */
export function combShort(tools: BeardTools) {
  combRows(tools);
  for (const side of [-1, 1]) combSideburns(tools, side);
  for (const side of [-1, 1]) {
    for (const { points, ...look } of whiskers) {
      tools.layMoustache(side, points, { ...look, shape: whiskerWidth });
    }
  }
}
