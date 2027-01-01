import { curve } from "../../build/geometry/curve.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { add, unit } from "../../build/geometry/vectors.ts";
import { degree } from "../../build/skeleton/rotations.ts";
import { NECK } from "../gnomes/knots.ts";
import { alongArc, facingOfDraped } from "./directions.ts";
import { PARTING } from "./hanging-strand.ts";
import { type HeadMap, outward } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import type { StrandLook } from "./strand-mesh.ts";
import { fine } from "./widths.ts";

const { cos, max, min, PI, sin, sqrt } = Math;

const pointCount = 8;

type FringeStrand = StrandLook & {
  /** Где кончик пряди и на какой он высоте. */
  x: number;
  y: number;
  /** Высота над кожей. */
  height: number;
};

/** Ряд прядей чёлки. */
type Row = {
  count: number;
  /** Насколько прядь сдвинута внутри своего места: 0.5 значит ровно посередине. */
  place: (pick: Pick) => number;
  /** Прядь на месте `aside`: -1 у правого виска и 1 у левого. */
  strandAt: (aside: number, pick: Pick) => FringeStrand;
};
type Pick = StrandLayer["pick"];

/** Ряды от кожи наружу. */
const rows: Row[] = [
  {
    count: 11,
    place: () => 0.5,
    strandAt: (aside, pick) => ({
      x: aside * 0.262 + pick(-0.01, 0.01),
      y: NECK + 0.44 - 0.045 * aside * aside + pick(-0.012, 0.024),
      height: 0.018,
      width: pick(0.028, 0.038),
      thickness: 0.02,
      shade: pick(0.76, 0.92),
    }),
  },
  {
    count: 13,
    place: (pick) => pick(0.1, 0.9),
    strandAt: (aside, pick) => ({
      x: aside * 0.27,
      y: NECK + 0.392 - 0.05 * aside * aside + pick(-0.012, 0.032),
      height: 0.03,
      width: pick(0.014, 0.024),
      thickness: 0.017,
      shade: pick(0.94, 1.14),
    }),
  },
  {
    count: 14,
    place: (pick) => pick(0, 1),
    strandAt: (aside, pick) => ({
      x: aside * 0.275,
      y: NECK + 0.376 - 0.05 * aside * aside + pick(-0.02, 0.05),
      height: 0.04,
      width: pick(0.006, 0.01),
      thickness: 0.009,
      shade: pick(1.04, 1.2),
    }),
  },
];

/** Чёлка редкая: сквозь неё виден лоб, а у висков она гуще и длиннее. */
export function layFringe({ lay, pick }: StrandLayer, { above }: HeadMap) {
  function layStrand({ x, y, height, ...look }: FringeStrand) {
    const angle = 70 + pick(-3, 3);
    const root = unit([PARTING + x * 0.35, sin(angle * degree), cos(angle * degree)]);
    const end = outward([x, y, sqrt(max(0.01, 0.09 - x * x))]);
    const bow = pick(-0.03, 0.03);
    const puff = pick(0.044, 0.058);
    const points = Array.from({ length: pointCount }, (_, index) => {
      const t = index / (pointCount - 1);
      const direction = unit(add(alongArc(root, end, t), [bow * sin(PI * t), 0, 0]));
      return above(
        direction,
        mix(0.012, height, step(0, 0.3, t)) + puff * sin(PI * min(1, t * 1.05)),
      );
    });
    lay({
      path: curve(points),
      facing: facingOfDraped,
      segments: 14,
      shape: fine,
      root: 0.8,
      twist: pick(-0.2, 0.2),
      ...look,
    });
  }

  for (const { count, place, strandAt } of rows) {
    for (let index = 0; index < count; index++) {
      layStrand(strandAt(((index + place(pick)) / count) * 2 - 1, pick));
    }
  }
}
