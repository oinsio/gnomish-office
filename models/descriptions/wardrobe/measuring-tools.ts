// Мерные инструменты судьи. Каждый описан в своих осях: вдоль Y он торчит из петли вверх.
import { step } from "../../build/geometry/numbers.ts";
import { box, disc, discY } from "../../build/geometry/solids.ts";
import type { Paint, Shape, Spot } from "../../build/model-description.ts";
import { brass, type Color, over, put, rgb, steel } from "../paint.ts";
import { join } from "./repeated-shapes.ts";

const { abs, max, min, round, sqrt } = Math;

/** Место точки в осях инструмента. */
type OnTool = { X: number; Y: number };

/** Часть инструмента из одного материала. */
export type ToolPart = {
  shape: Shape;
  paintSpot: (spot: Spot, paint: Paint, on: OnTool) => void;
};

/** Деления шкалы: через какое расстояние они идут и какой они толщины. */
const tick = (y: number, every: number, width: number): number => {
  const count = y / every;
  return step(width, width * 0.4, abs(count - round(count)) * every);
};

function putMatte(paint: Paint, color: Color, rough: number) {
  put(paint, color);
  paint.rough = rough;
  paint.metal = 0;
}

const metal: ToolPart["paintSpot"] = (spot, paint) => brass(paint, spot);

/** Деревянная линейка с латунным концом. */
export const ruler: ToolPart[] = [
  {
    shape: box([0, 0.065, 0], [0.0165, 0.115, 0.0045], 0.002),
    paintSpot: (_spot, paint, { X, Y }) => {
      putMatte(paint, rgb("#d9a24a"), 0.6);
      const short = tick(Y, 0.0125, 0.0016) * step(-0.004, -0.001, X - 0.002) * 0.9;
      over(paint, rgb("#4a2a12"), short + tick(Y, 0.0625, 0.0018) * 0.6);
    },
  },
  { shape: box([0, 0.176, 0], [0.018, 0.009, 0.006], 0.002), paintSpot: metal },
];

/** Губка штангенциркуля. К концу она сужается, поэтому её длина зависит от точки. */
const jaw =
  (height: number): Shape =>
  (x, y, z) => {
    const length = 0.05 - 0.35 * abs(y - height);
    return box([0.018, height, 0], [length, 0.0115, 0.0055], 0.002)(x, y, z);
  };

/** Штангенциркуль. Верхняя губка неподвижная, нижняя ездит по штанге вместе с рамкой. */
export const caliper: ToolPart[] = [
  {
    shape: join([
      box([0, 0.07, 0], [0.0105, 0.125, 0.0045], 0.002),
      jaw(0.186),
      jaw(0.128),
      box([0, 0.094, 0.001], [0.0185, 0.032, 0.0075], 0.003),
    ]),
    paintSpot: (spot, paint, { X, Y }) => {
      steel(paint, spot);
      over(paint, rgb("#eef2f7"), 0.35);
      if (abs(X) >= 0.0095 || Y >= 0.06) return;
      over(paint, rgb("#2c313a"), tick(Y, 0.0085, 0.0012) * step(0.004, -0.002, X) * 0.85);
    },
  },
  { shape: disc([0, 0.09, 0.011], 0.0105, 0.006, 0.002), paintSpot: metal },
];

function pencilColor(y: number): Color {
  if (y < 0.128) return rgb("#c2261a");
  return rgb(y < 0.158 ? "#e6bd84" : "#2a2428");
}

const pencilBody = discY([0, 0.055, 0], 0.0092, 0.115, 0.001);

/** Красный карандаш, заточенный сверху. */
export const pencil: ToolPart[] = [
  {
    shape: (x, y, z) => {
      const toCone = (sqrt(x * x + z * z) - (0.172 - y) * 0.27) * 0.96;
      return max(pencilBody(x, y, z), toCone);
    },
    paintSpot: (_spot, paint, { Y }) => putMatte(paint, pencilColor(Y), 0.5),
  },
];

export const nearest = (distances: number[]): number => distances.indexOf(min(...distances));
