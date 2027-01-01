import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { cross, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { degree } from "../../build/skeleton/rotations.ts";
import type { Knot } from "../gnomes/knots.ts";
import { addAll, angleBetween } from "./directions.ts";
import { layEdgeStrand } from "./edge-strand.ts";
import { fromMiddle, type HeadMap, outward, towards } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { tapered, tuft, type WidthAlong } from "./widths.ts";

const { cos, exp, min, PI, sin } = Math;

/** Ряд прядей, зачёсанных к резинке. */
type Row = {
  count: number;
  /** На сколько ряд дальше края волос и насколько неровно лежат его корни. */
  beyond: number;
  uneven: number;
  /** Высота над кожей вдоль пряди. */
  height: (share: number) => number;
  shape: WidthAlong;
};
type Rows = [Row, Row, Row];

const thickWidth = tapered({ start: 0.82, grownAt: 0.2, thinsFrom: 0.55, end: 0.34 });
const fullWidth: WidthAlong = (t) => step(-0.05, 0.3, t) * mix(1, 0.34, step(0.55, 1, t));

// Нижний ряд выходит прямо из кожи: корни утоплены, поэтому кромка у лба плавная, без ступенек.
// Верхние ряды выходят из-под него.

const livelyRows: Rows = [
  {
    count: 52,
    beyond: -0.1,
    uneven: 0.005,
    height: (t) => mix(-0.034, 0.012, step(0, 0.17, t)),
    shape: thickWidth,
  },
  { count: 30, beyond: 0.1, uneven: 0.012, height: () => 0.012 + 0.004, shape: fullWidth },
  { count: 28, beyond: 0.26, uneven: 0.012, height: () => 0.012 + 0.008, shape: fullWidth },
];

const neatRows: Rows = [
  {
    count: 78,
    beyond: -0.1,
    uneven: 0.002,
    height: (t) => mix(-0.034, 0.012, step(0, 0.09, t)),
    shape: (t) => thickWidth(t) * mix(0.35, 1, step(0, 0.2, t)),
  },
  {
    count: 30,
    beyond: -0.07,
    uneven: 0.012,
    height: (t) => mix(-0.034, 0.014 + 0.005, step(0, 0.17, t)),
    shape: tuft,
  },
  {
    count: 28,
    beyond: -0.04,
    uneven: 0.012,
    height: (t) => mix(-0.034, 0.014 + 0.01, step(0, 0.17, t)),
    shape: tuft,
  },
];

/** Направление от середины головы туда, где волосы стянуты. */
export const towardsKnot = ({ at, axis }: Knot): Vector =>
  outward(subtract(at, scale(axis, 0.035)));

type EdgeAt = (turn: number) => number | null;

/**
 * Зачёсывает волосы от лба и висков к резинке: у корня они круто поднимаются, а к резинке ложатся.
 */
function layRows(
  { lay, pick }: StrandLayer,
  { radius }: HeadMap,
  rows: Rows,
  { edgeAt, end }: { edgeAt: EdgeAt; end: Vector },
) {
  function layStrand(row: Row, number: number, index: number) {
    const isLowest = number === 0;
    const position = index + 0.33 * number + pick(-0.1, 0.1);
    const turn = ((position / row.count) * 2 - 1) * PI * 0.985;
    const edge = edgeAt(turn);
    if (edge === null) return;
    const root = towards(edge + row.beyond + pick(-row.uneven, row.uneven), turn);
    const angle = angleBetween(root, end);
    const top = clamp(cos(turn) * 0.75 + 0.3);
    const bow = pick(-0.1, 0.1) * (1 + top * 0.6);
    const aside = unit(cross(root, end));
    const puff = mix(0.016, 0.088, top ** 1.3) * pick(0.88, 1.1) * (1 - number * 0.06);
    lay({
      path: (t) => {
        const share = min(0.985, t);
        const direction = unit(
          addAll(
            scale(root, sin((1 - share) * angle) / sin(angle)),
            scale(end, sin(share * angle) / sin(angle)),
            scale(aside, bow * sin(PI * t)),
          ),
        );
        const rise = sin(PI * min(1, t ** 0.62)) ** 0.8;
        return fromMiddle(direction, radius(direction) + row.height(t) + puff * rise);
      },
      facing: outward,
      width: pick(0.046, 0.06),
      thickness: 0.026,
      segments: isLowest ? 18 : 14,
      shape: row.shape,
      shade: (number === 2 ? 1.05 : 1) * pick(0.95, 1.07),
      root: isLowest ? 1 : 0.95,
      twist: pick(-0.18, 0.18),
    });
  }

  for (const [number, row] of rows.entries()) {
    for (let index = 0; index < row.count; index++) layStrand(row, number, index);
  }
}

/** Пышный зачёс, из которого выбиваются пряди. */
export function pullBackLoosely(strands: StrandLayer, head: HeadMap, knot: Knot) {
  layRows(strands, head, livelyRows, { edgeAt: head.rootsAt, end: towardsKnot(knot) });
}

/**
 * Гладкий зачёс с ровным краем. `dipAt` говорит, на сколько край волос опущен в стороне `turn`.
 */
export function pullBackSmoothly(
  strands: StrandLayer,
  head: HeadMap,
  knot: Knot,
  dipAt: (turn: number) => number,
) {
  // Край сглажен, поэтому посередине лба нет выемки.
  const edgeAt: EdgeAt = (turn) => {
    const edges = [-4, -3, -2, -1, 0, 1, 2, 3, 4]
      .map((shift) => head.rootsAt(turn + shift * 3.5 * degree))
      .filter((edge) => edge !== null);
    if (edges.length === 0) return null;
    return edges.reduce((sum, edge) => sum + edge, 0) / edges.length - dipAt(turn);
  };
  layRows(strands, head, neatRows, { edgeAt, end: towardsKnot(knot) });
  layEdgeStrand(strands, head, edgeAt, [-105 * degree, 105 * degree]);
}

/** Посередине лба край волос гномки опущен, поэтому лоб округлый. */
export const ladyDip = (turn: number): number => 0.09 * exp(-((turn / 0.24) ** 2));
export const noDip = (): number => 0;
