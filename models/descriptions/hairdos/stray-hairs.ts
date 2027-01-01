import { add, cross, dot, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import type { Knot } from "../gnomes/knots.ts";
import { addAll } from "./directions.ts";
import { type HeadMap, outward, towards } from "./head-map.ts";
import { towardsKnot } from "./pulled-back.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { vanishing } from "./widths.ts";

const { PI, sin } = Math;

type Hair = {
  root: Vector;
  /** Куда волосок растёт и куда смотрит кожа под ним. */
  along: Vector;
  facing: Vector;
  length: number;
  /** На сколько опускается его кончик. */
  sag: number;
  width: number;
  /** Место на хвосте, если волосок выбивается из него. */
  onTail?: number;
};

const thinWidth = vanishing(0.6);

/** Кладёт короткий волосок, который выбивается из причёски. */
export function layStrayHair({ lay, pick }: StrandLayer, hair: Hair) {
  const { root, along, facing, length, sag, width, onTail } = hair;
  const aside = unit(cross(along, facing));
  lay({
    path: (t) =>
      addAll(
        root,
        scale(along, length * t),
        scale(facing, -sag * t * t),
        scale(aside, sag * 0.6 * sin(PI * 1.3 * t)),
      ),
    facing: () => facing,
    width,
    thickness: width * 0.7,
    segments: 8,
    shade: pick(0.95, 1.12),
    root: 0.8,
    shape: thinWidth,
    ...(onTail !== undefined && { tail: () => onTail, fixed: true }),
  });
}

/** Сколько волосков выбивается и во сколько раз они короче, ровнее и тоньше, чем у пышной причёски. */
type StrayMeasures = {
  neck: { count: number; length: number; width: number };
  around: { count: number; sag: number; width: number };
};
export const manyStrays: StrayMeasures = {
  neck: { count: 9, length: 1, width: 1 },
  around: { count: 26, sag: 1, width: 1 },
};
export const fewStrays: StrayMeasures = {
  neck: { count: 18, length: 0.7, width: 0.3 },
  around: { count: 12, sag: 0.25, width: 0.6 },
};

/** Кладёт короткие волоски на шее и вокруг зачёса. */
export function layStrayHairs(
  strands: StrandLayer,
  { above, rootsAt }: HeadMap,
  knot: Knot,
  { neck, around }: StrayMeasures,
) {
  const { pick } = strands;
  const end = towardsKnot(knot);

  for (let index = 0; index < neck.count; index++) {
    const turn = ((index / (neck.count - 1)) * 2 - 1) * 0.5 + PI;
    const edge = rootsAt(turn > PI ? turn - 2 * PI : turn);
    if (edge === null) continue;
    const direction = towards(edge - 0.02, turn);
    layStrayHair(strands, {
      root: above(direction, 0.012),
      along: unit([pick(-0.35, 0.35), -1, -0.25]),
      facing: unit([direction[0], 0, direction[2]]),
      length: pick(0.08, 0.15) * neck.length,
      sag: pick(-0.02, 0.05),
      width: pick(0.01, 0.018) * neck.width,
    });
  }

  for (let index = 0; index < around.count; index++) {
    const turn = pick(-2.1, 2.1);
    const edge = rootsAt(turn);
    if (edge === null) continue;
    const root = above(towards(edge + pick(0.02, 0.7), turn), 0.05);
    const facing = outward(root);
    const towardsEnd = unit(subtract(end, scale(facing, dot(end, facing))));
    const lifted = add(scale(facing, pick(0.25, 0.6)), [pick(-0.4, 0.4), 0, 0]);
    layStrayHair(strands, {
      root,
      along: unit(add(towardsEnd, lifted)),
      facing,
      length: pick(0.09, 0.18),
      sag: pick(0.03, 0.1) * around.sag,
      width: pick(0.004, 0.008) * around.width,
    });
  }
}
