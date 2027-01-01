import { curve } from "../../build/geometry/curve.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { NECK } from "../gnomes/knots.ts";
import { aroundHead, type HeadMap } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { STILL } from "./strands.ts";
import { hanging } from "./widths.ts";

const rows = 5;
/** Места возле уха и на затылке, в градусах от лица, и сколько там прядей в ряду. */
const places = [
  { from: 65, to: 85, count: 8 },
  { from: 106, to: 180, count: 22 },
];
const pathShares = [0, 0.25, 0.5, 0.75, 1];

/**
 * Короткие волосы под распущенными: они лежат прямо на голове возле уха и на затылке. Их видно, когда
 * гномка легла и длинные волосы опали.
 */
export function layShortNape({ lay, pick }: StrandLayer, { above }: HeadMap) {
  function layStrand(side: number, row: number, angle: number) {
    const top = NECK + 0.05 + 0.075 * row + pick(-0.025, 0.025);
    const length = pick(0.22, 0.3);
    const lean = pick(-3, 3);
    const points = pathShares.map((t): Vector => {
      const direction = aroundHead(side, angle + lean * t, top + 0.05 - length * t);
      return above(direction, mix(0.02, mix(0.045, 0.037, row / 4), step(0, 0.2, t)));
    });
    lay({
      path: curve(points),
      facing: ([x, , z]) => unit([x, 0, z + 0.05]),
      width: pick(0.017, 0.027),
      thickness: 0.01,
      segments: 10,
      shape: hanging,
      root: 0.86,
      shade: mix(0.78, 0.92, row / 4) * pick(0.9, 1.1),
      grain: (t) => 0.05 + 0.3 * t,
      tail: () => STILL,
      fixed: true,
    });
  }

  function layRow(side: number, row: number, { from, to, count }: (typeof places)[number]) {
    for (let index = 0; index < count; index++) {
      const position = index + (row % 2 ? 0.7 : 0.3) + pick(-0.2, 0.2);
      layStrand(side, row, mix(from, to, position / count));
    }
  }

  for (const side of [-1, 1]) {
    for (const place of places) {
      for (let row = 0; row < rows; row++) layRow(side, row, place);
    }
  }
}
