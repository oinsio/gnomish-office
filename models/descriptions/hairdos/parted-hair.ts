import { curve } from "../../build/geometry/curve.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { degree } from "../../build/skeleton/rotations.ts";
import { bendThrough, facingOfDraped } from "./directions.ts";
import { layEdgeStrand } from "./edge-strand.ts";
import { layFrontOfEar, spread } from "./front-of-ear.ts";
import { besideParting, fromMiddle, type HeadMap, towards } from "./head-map.ts";
import {
  createPartedStrand,
  type EdgeAt,
  type KnotPair,
  type PartedStrand,
  wayToKnot,
} from "./parted-strand.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { even, smooth, smoothFine, tuft } from "./widths.ts";

const { exp, PI } = Math;

/** Слой прядей. `look` каждый раз выбирает новые случайные размеры. */
type Layer = {
  count: number;
  look: (pick: StrandLayer["pick"], place: number) => Omit<PartedStrand, "side" | "place">;
};

/** У края волос прядь начинается острым кончиком, а у пробора тупым. */
const shapeAt = (place: number) => (place < 0.5 ? tuft : smooth);

/** Слои от кожи наружу: сначала широкие и тёмные, потом тонкие и светлые. */
const layers: Layer[] = [
  { count: 44, look: () => ({ height: 0.012, width: 0.036, thickness: 0.014, shade: 0.82 }) },
  {
    count: 54,
    look: (pick, place) => ({
      height: 0.021,
      width: pick(0.024, 0.032),
      thickness: 0.018,
      shade: pick(0.9, 1.05),
      below: 0.07,
      shape: shapeAt(place),
    }),
  },
  {
    count: 44,
    look: (pick, place) => ({
      height: 0.029,
      width: pick(0.015, 0.023),
      thickness: 0.018,
      shade: pick(0.96, 1.14),
      below: pick(0.05, 0.075),
      shape: shapeAt(place),
    }),
  },
  {
    count: 24,
    look: (pick) => ({
      height: 0.035,
      width: pick(0.006, 0.011),
      thickness: 0.009,
      shade: pick(1.05, 1.22),
      below: pick(0.03, 0.07),
      shape: tuft,
    }),
  },
];

/**
 * Под пробором лежат пряди вдоль него до самого затылка, иначе между левыми и правыми волосами
 * видна гладкая основа.
 */
function layAlongParting({ lay }: StrandLayer, { above }: HeadMap, side: number) {
  lay({
    path: (t) =>
      above(
        besideParting(side * 0.3, mix(40, 172, t)),
        mix(-0.02, 0.03, step(0, 0.08, t) * step(1, 0.92, t)),
      ),
    facing: facingOfDraped,
    width: 0.016,
    thickness: 0.008,
    segments: 20,
    shape: even,
    root: 1,
    shade: 0.8,
    grain: (t) => 0.06 + 0.12 * t,
  });
  for (const [aside, width, angle] of [
    [0.35, 0.028, 18],
    [1.1, 0.032, 18.5],
    [2, 0.034, 20.5],
    [3, 0.034, 23],
  ] as const) {
    lay({
      path: (t) =>
        above(
          besideParting(side * aside * mix(1, 0.6, t), mix(angle, 74, t)),
          mix(-0.02, 0.011, step(0, 0.1, t)),
        ),
      facing: facingOfDraped,
      width,
      thickness: 0.009,
      segments: 12,
      shape: smooth,
      root: 0.9,
      shade: 0.84,
      grain: (t) => 0.06 + 0.1 * t,
    });
  }
}

const neckStrands = 22;
const neckSteps = 6;

/** На затылке волосы поднимаются от шеи к узлу. */
function layNeckToKnot({ lay, pick }: StrandLayer, head: HeadMap, knots: KnotPair) {
  for (let index = 0; index < neckStrands; index++) {
    const turn = (((index + 0.5) / neckStrands) * 2 - 1) * 62 * degree + PI;
    const isRight = turn > PI;
    const edge = head.rootsAt(isRight ? turn - 2 * PI : turn);
    if (edge === null) continue;
    const root = towards(edge - 0.05, turn);
    const knot = wayToKnot(knots, isRight ? -1 : 1);
    const points = Array.from({ length: neckSteps + 1 }, (_, at) => {
      const t = at / neckSteps;
      const direction = bendThrough([root, knot.direction], t);
      const onHead = head.radius(direction) + mix(-0.02, 0.016, step(0, 0.3, t));
      return fromMiddle(direction, mix(onHead, knot.distance - 0.01, step(0.5, 1, t)));
    });
    lay({
      path: curve(points),
      facing: facingOfDraped,
      width: pick(0.034, 0.046),
      thickness: 0.022,
      segments: 10,
      shape: smooth,
      root: 0.9,
      shade: pick(0.82, 0.98),
    });
  }
}

const strayCount = 4;

/** Зачёсывает волосы от лица и пробора к узлам. Пробор прямой, волосы уходят над ушами назад. */
export function layPartedHair(strands: StrandLayer, head: HeadMap, knots: KnotPair) {
  const { pick } = strands;

  /** Посередине лба край опущен, чтобы лоб был округлым, а не треугольным. */
  const edgeAt: EdgeAt = (turn) => {
    const edge = head.rootsAt(turn);
    return edge === null ? null : edge - 0.13 * exp(-((turn / 0.27) ** 2));
  };

  const layStrand = createPartedStrand(strands, head, { edgeAt, knots });

  for (const side of [-1, 1]) {
    layEdgeStrand(strands, head, edgeAt, [side * 2 * degree, side * 112 * degree]);
    layAlongParting(strands, head, side);
    for (const { count, look } of layers) {
      for (const place of spread(strands, count)) layStrand({ side, place, ...look(pick, place) });
    }
  }
  for (const side of [-1, 1]) layFrontOfEar(strands, head, side);
  layNeckToKnot(strands, head, knots);
  // Несколько волосков выбиваются у виска и на шее.
  for (let index = 0; index < strayCount; index++) {
    layStrand({
      side: index % 2 ? 1 : -1,
      place: pick(0.52, 0.95),
      height: 0.043,
      width: pick(0.003, 0.005),
      thickness: 0.005,
      shade: 1.12,
      shape: smoothFine,
    });
  }
}
