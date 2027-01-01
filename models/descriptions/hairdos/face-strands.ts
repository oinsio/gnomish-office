import { curve } from "../../build/geometry/curve.ts";
import { subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { NECK } from "../gnomes/knots.ts";
import type { StrandLayer } from "./strand-layer.ts";
import type { StrandLook } from "./strand-mesh.ts";
import { drawn, lean, vanishing } from "./widths.ts";

const { PI, sin } = Math;

// Пути прядей даны для левой стороны, высота отсчитана от шеи.

const alongCheek: Vector[] = [
  [0.13, 0.605, 0.185],
  [0.215, 0.6, 0.2],
  [0.285, 0.52, 0.185],
  [0.322, 0.4, 0.15],
  [0.336, 0.28, 0.135],
  [0.328, 0.17, 0.145],
  [0.306, 0.07, 0.165],
  [0.3, 0, 0.185],
  [0.322, -0.055, 0.2],
];
const alongTemple: Vector[] = [
  [0.17, 0.555, 0.225],
  [0.25, 0.515, 0.205],
  [0.3, 0.42, 0.175],
  [0.316, 0.31, 0.16],
  [0.308, 0.21, 0.172],
  [0.29, 0.13, 0.19],
  [0.292, 0.075, 0.205],
];
const byEar: Vector[] = [
  [0.32, 0.34, 0],
  [0.35, 0.25, 0],
  [0.345, 0.13, 0.015],
  [0.325, 0.03, 0.03],
  [0.33, -0.06, 0.04],
];
/** Пряди, которые идут по одному пути. */
type Group = {
  way: Vector[];
  count: number;
  /** Насколько прядь отклоняется от пути посередине и на кончике. */
  bend: number;
  tip: number;
  look: (index: number, pick: StrandLayer["pick"]) => StrandLook;
};

/** Пряди с одной стороны. `more` говорит, на сколько прядей слева больше, чем справа. */
const groupsOf = (more: number): Group[] => [
  {
    way: alongCheek,
    count: 3 + more,
    bend: 0.024,
    tip: 0.07,
    look: (index, pick) => ({
      width: pick(0.018, 0.032),
      thickness: 0.022,
      shade: 0.9 + 0.06 * index,
      root: 0.95,
      shape: lean,
    }),
  },
  {
    way: alongTemple,
    count: 2 + more,
    bend: 0.022,
    tip: 0.06,
    look: (index, pick) => ({
      width: pick(0.014, 0.024),
      thickness: 0.016,
      shade: 0.95 + 0.05 * index,
      root: 0.95,
      shape: lean,
    }),
  },
  {
    way: byEar,
    count: 3,
    bend: 0.022,
    tip: 0.05,
    look: (_, pick) => ({
      width: pick(0.014, 0.024),
      thickness: 0.014,
      segments: 12,
      shade: pick(0.85, 1),
    }),
  },
];
/** Одиночные волоски идут по всем путям по очереди. */
const ways = [alongCheek, alongTemple, byEar];
const hairsPerSide = 8;
const hairWidth = vanishing(0.45);
const headMiddle: Vector = [0, NECK + 0.33, -0.06];

/**
 * Кладёт пряди у лица: они выходят из-под зачёса у виска, огибают щёку и заканчиваются острыми
 * кончиками.
 */
export function layFaceStrands({ lay, pick }: StrandLayer) {
  /** Сдвигает путь, чтобы пряди не повторяли друг друга. `tip` говорит, насколько отходит кончик. */
  function vary(way: Vector[], bend: number, tip: number): Vector[] {
    const [a, b, c] = [pick(-1, 1), pick(-1, 1), pick(-1, 1)];
    return way.map(([x, y, z], index) => {
      const t = index / (way.length - 1);
      return [
        x + bend * a * sin(PI * t * 0.9) + tip * b * t ** 3,
        y + tip * 0.8 * c * t ** 4,
        z + bend * 0.6 * b * sin(PI * t) + 0.006,
      ];
    });
  }

  const layAlong = (side: number, way: Vector[], look: StrandLook) =>
    lay({
      path: curve(way.map(([x, y, z]) => [side * x, NECK + y, z])),
      facing: (point) => unit(subtract(point, headMiddle)),
      segments: 18,
      root: 0.62,
      shape: drawn,
      ...look,
    });

  function layGroup(side: number, { way, count, bend, tip, look }: Group) {
    for (let index = 0; index < count; index++) {
      layAlong(side, vary(way, bend, tip), look(index, pick));
    }
  }

  function layHairs(side: number) {
    for (let index = 0; index < hairsPerSide; index++) {
      const way = ways[index % ways.length] as Vector[];
      layAlong(side, vary(way, 0.045, 0.1), {
        width: pick(0.004, 0.008),
        thickness: 0.006,
        segments: 16,
        shade: 1.05,
        shape: hairWidth,
      });
    }
  }

  for (const side of [-1, 1]) {
    for (const group of groupsOf(side > 0 ? 1 : 0)) layGroup(side, group);
    layHairs(side);
  }
}
