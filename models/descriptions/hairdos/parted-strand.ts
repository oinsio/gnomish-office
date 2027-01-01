import { curve } from "../../build/geometry/curve.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { length, subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { degree } from "../../build/skeleton/rotations.ts";
import { NECK } from "../gnomes/knots.ts";
import { bendThrough, facingOfDraped } from "./directions.ts";
import {
  aroundHead,
  besideParting,
  fromMiddle,
  type HeadMap,
  MIDDLE,
  outward,
  towards,
} from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import type { StrandLook } from "./strand-mesh.ts";
import { smooth } from "./widths.ts";

const { abs, max, min, PI, sin } = Math;

/** Узлы, к которым зачёсаны волосы с левой и с правой стороны. */
export type KnotPair = { left: Vector; right: Vector };

/** Направление на узел и расстояние до него. */
export function wayToKnot({ left, right }: KnotPair, side: number) {
  const knot = side > 0 ? left : right;
  return { direction: outward(knot), distance: length(subtract(knot, MIDDLE)) };
}

export type PartedStrand = StrandLook & {
  /** 1 слева и -1 справа. */
  side: number;
  /** Где растёт прядь: 0 у виска, 0.5 у начала пробора надо лбом, 1 на макушке. */
  place: number;
  /** Высота над кожей. */
  height: number;
  /** На сколько прядь начинается ниже края волос у лба. */
  below?: number;
};

/** Под каким наклоном начинаются волосы в стороне `turn`. */
export type EdgeAt = (turn: number) => number | null;

const turnToTemple = 104;
const pathSteps = 12;

/**
 * Корни идут одной линией: от виска по краю волос до пробора и дальше по пробору к макушке. Отдаёт
 * направление на корень и то, как высоко над кожей прядь там и дальше.
 */
function findStart({ side, place, height, below = 0.09 }: PartedStrand, edgeAt: EdgeAt) {
  if (place < 0.5) {
    const aside = side * (1 - 2 * place) * turnToTemple * degree;
    const turn = side * max(abs(aside), 0.02);
    const edge = edgeAt(turn);
    if (edge === null) throw new Error(`в стороне ${turn} нет края волос`);
    const tilt = edge + mix(0.075, -below, step(0, 1, abs(turn)));
    return { direction: towards(tilt, turn), rootHeight: -0.05, height };
  }
  const alongParting = max(0, 2 * place - 1);
  const grown = step(0, 0.2, alongParting);
  return {
    direction: besideParting(side * 0.25, mix(17, 176, alongParting)),
    rootHeight: mix(-0.03, 0.028, grown),
    height: height + 0.012 * grown,
  };
}

/** Прядь от виска ложится на ухо, а прядь с макушки проходит выше всех. */
function wayOverEar(side: number, place: number): [over: Vector, low: Vector] {
  const alongParting = max(0, 2 * place - 1);
  const alongEdge = min(1, 2 * place);
  const swell = sin(PI * alongParting);
  return [
    aroundHead(
      side,
      mix(84, 94, alongEdge) + 78 * alongParting,
      NECK + mix(0.37, 0.485, alongEdge) - 0.155 * alongParting + 0.12 * swell,
    ),
    aroundHead(
      side,
      mix(122, 140, alongEdge) + 36 * alongParting,
      NECK + mix(0.33, 0.36, alongEdge) - 0.11 * alongParting + 0.03 * swell,
    ),
  ];
}

/** Отдаёт функцию, которая кладёт прядь от лица или пробора к узлу. */
export function createPartedStrand(
  { lay, pick }: StrandLayer,
  { radius }: HeadMap,
  { edgeAt, knots }: { edgeAt: EdgeAt; knots: KnotPair },
) {
  return (strand: PartedStrand) => {
    const { side, place, height, below: _, ...look } = strand;
    const start = findStart(strand, edgeAt);
    const knot = wayToKnot(knots, side);
    const lift = pick(0.014, 0.022) * (1 + 0.4 * sin(PI * place));
    const [over, low] = wayOverEar(side, place);
    const points = Array.from({ length: pathSteps + 1 }, (_, index) => {
      const t = index / pathSteps;
      const direction = bendThrough([start.direction, over, over, low, knot.direction], t);
      const onHead =
        radius(direction) +
        mix(start.rootHeight, start.height, step(0, 0.07, t)) +
        lift * sin(PI * min(1, t * 1.15 + 0.05));
      const atKnot = knot.distance - 0.012 + height * 0.5;
      return fromMiddle(direction, mix(onHead, atKnot, step(0.74, 1, t)));
    });
    lay({
      path: curve(points),
      facing: facingOfDraped,
      segments: 16,
      shape: smooth,
      root: 0.92,
      twist: pick(-0.1, 0.1),
      ...look,
    });
  };
}
