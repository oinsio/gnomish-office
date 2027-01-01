import { curve } from "../../build/geometry/curve.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import type { Vector } from "../../build/model-description.ts";
import { type HeadMap, outward, towards } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { even } from "./widths.ts";

const pointCount = 26;
/** На сколько прядь ниже края волос. */
const drop = 0.055;

/**
 * Кладёт прядь вдоль края волос. Она закрывает корни, поэтому край ровный. `edgeAt` говорит, под каким
 * наклоном идёт край, а `from` и `to` это стороны, между которыми лежит прядь.
 */
export function layEdgeStrand(
  { lay }: StrandLayer,
  { above }: HeadMap,
  edgeAt: (turn: number) => number | null,
  [from, to]: [from: number, to: number],
) {
  const points: Vector[] = [];
  for (let index = 0; index <= pointCount; index++) {
    const share = index / pointCount;
    const turn = mix(from, to, share);
    const edge = edgeAt(turn);
    if (edge === null) continue;
    // Концы пряди уходят под кожу.
    const height = mix(-0.02, 0.008, step(0, 0.06, share) * step(1, 0.94, share));
    points.push(above(towards(edge - drop, turn), height));
  }
  lay({
    path: curve(points),
    facing: outward,
    width: 0.02,
    thickness: 0.012,
    segments: 40,
    shape: even,
    root: 1,
    shade: 0.9,
    grain: (share) => 0.06 + 0.1 * share,
  });
}
