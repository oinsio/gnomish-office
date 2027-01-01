import { landOn } from "../../build/geometry/frame.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { scale, unit } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { whiskerTaper } from "../gnomes/beard-locks.ts";
import { NECK } from "../gnomes/knots.ts";
import { addAll } from "./directions.ts";
import type { LayMoustache } from "./moustache.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { lean } from "./widths.ts";

const { abs, cos, max, min, PI, round, sin } = Math;

/** Ряд прядей бороды. Угол `angle` отсчитан от подбородка к уху. */
type Row = {
  count: number;
  /** До какого угла идёт ряд и на какой высоте от шеи он растёт. */
  reach: number;
  heightAt: (angle: number) => number;
  length: number;
  width: number;
  shade: number;
  /** Насколько отвесно лежат пряди. */
  down: number;
};

/** Ряды снизу вверх: верхние лежат поверх нижних. */
const rows: Row[] = [
  {
    count: 13,
    reach: 1.3,
    heightAt: (angle) => -0.1 + 0.1 * angle * angle * 0.55,
    length: 0.21,
    width: 0.05,
    shade: 0.9,
    down: 1.05,
  },
  {
    count: 15,
    reach: 1.42,
    heightAt: (angle) => -0.045 + 0.09 * angle * angle * 0.6,
    length: 0.215,
    width: 0.048,
    shade: 0.95,
    down: 1,
  },
  {
    count: 16,
    reach: 1.52,
    heightAt: (angle) => 0.005 + 0.08 * angle * angle * 0.6,
    length: 0.2,
    width: 0.044,
    shade: 1,
    down: 0.92,
  },
  {
    count: 14,
    reach: 1.55,
    heightAt: (angle) => 0.055 + 0.065 * angle * angle * 0.6,
    length: 0.17,
    width: 0.042,
    shade: 1.03,
    down: 0.9,
  },
  {
    count: 12,
    reach: 1.62,
    heightAt: (angle) => 0.105 + 0.036 * angle * angle,
    length: 0.13,
    width: 0.036,
    shade: 1.05,
    down: 0.95,
  },
];

/** Во сколько раз больше прядей, чем в таблице, и во сколько раз они тоньше. */
const denser = 1.7;
const thinner = 0.62;

/** Книзу борода сужается клином и ложится на грудь: так она проходит между руками. */
function narrowDown([x, y, z]: Vector): Vector {
  const low = step(NECK + 0.12, NECK - 0.2, y);
  const half = mix(0.34, 0.12, clamp((NECK + 0.1 - y) / 0.36));
  const narrowed = x / (1 + (x / half) ** 4) ** 0.25;
  const chest = mix(0.23, 0.34, step(NECK - 0.12, NECK - 0.36, y)) - 1.4 * narrowed * narrowed;
  return [narrowed, y, z + low * max(0, chest - z)];
}

function layRows({ lay, pick }: StrandLayer, beard: Shape) {
  function layStrand(row: Row, index: number, count: number) {
    const angle = (((index + 0.5) / count) * 2 - 1) * row.reach + pick(-0.05, 0.05);
    const [aside, ahead] = [sin(angle), cos(angle)];
    const isNearEar = abs(angle) > 1.25;
    const root = landOn(
      beard,
      [aside * 0.8, NECK + row.heightAt(angle), ahead * 0.8],
      [-aside, 0, -ahead],
    ).origin;
    const facing = unit([aside, 0.15, ahead]);
    const along = unit([
      aside * (isNearEar ? 0.12 : 0.4) + pick(-0.12, 0.12),
      -row.down,
      ahead * 0.34 + (isNearEar ? 0.25 : 0),
    ]);
    const length = row.length * mix(1, 0.5, (angle / row.reach) ** 2) * pick(0.88, 1.15);
    const bow = pick(-0.085, 0.085);
    lay({
      path: (t) => {
        const swell = 0.016 + 0.04 * sin(PI * min(1, t * 1.05)) + 0.03 * t ** 3;
        const bend = bow * sin(PI * t * 0.8) * 0.5 + bow * 0.4 * t * t + aside * 0.05 * t * t;
        return narrowDown(
          addAll(root, scale(along, length * t), scale(facing, swell), [bend, 0, 0]),
        );
      },
      facing: () => facing,
      width: row.width * thinner * pick(0.8, 1.2),
      thickness: 0.026,
      white: true,
      segments: 7,
      shade: row.shade * pick(0.86, 1.06),
      root: 0.5,
      twist: pick(-0.4, 0.4),
      shape: lean,
    });
  }

  for (const row of rows) {
    const count = round(row.count * denser);
    for (let index = 0; index < count; index++) layStrand(row, index, count);
  }
}

/** Пряди усов слева: путь от середины губы к щеке. Правые им зеркальны. */
const moustache: { path: Vector[]; width: number; thickness: number; shade: number }[] = [
  {
    path: [
      [0.004, 0.103, 0.37],
      [0.07, 0.102, 0.372],
      [0.14, 0.072, 0.35],
      [0.21, 0.05, 0.31],
      [0.268, 0.075, 0.285],
      [0.295, 0.14, 0.29],
    ],
    width: 0.052,
    thickness: 0.045,
    shade: 1.06,
  },
  {
    path: [
      [0.01, 0.12, 0.365],
      [0.07, 0.13, 0.36],
      [0.14, 0.108, 0.335],
      [0.2, 0.09, 0.3],
      [0.24, 0.1, 0.28],
    ],
    width: 0.034,
    thickness: 0.032,
    shade: 1.1,
  },
  {
    path: [
      [0.012, 0.085, 0.372],
      [0.06, 0.07, 0.375],
      [0.115, 0.035, 0.36],
      [0.165, 0.01, 0.335],
      [0.2, 0, 0.315],
    ],
    width: 0.034,
    thickness: 0.03,
    shade: 1,
  },
  {
    path: [
      [0.02, 0.1, 0.375],
      [0.09, 0.095, 0.375],
      [0.16, 0.06, 0.352],
      [0.225, 0.065, 0.31],
      [0.262, 0.105, 0.29],
    ],
    width: 0.02,
    thickness: 0.045,
    shade: 1.12,
  },
];

/** Широкая белая борода деда и его усы. */
export function growWideBeard(strands: StrandLayer, beard: Shape, layMoustache: LayMoustache) {
  layRows(strands, beard);
  for (const side of [-1, 1]) {
    for (const { path, ...look } of moustache) {
      layMoustache(side, path, { ...look, white: true, shape: whiskerTaper });
    }
  }
}
