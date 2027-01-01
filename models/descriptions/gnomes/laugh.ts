import { smax } from "../../build/geometry/blend.ts";
import { step } from "../../build/geometry/numbers.ts";
import type { Paint, Shape, Spot } from "../../build/model-description.ts";
import { over, rgb } from "../paint.ts";
import { type LaughMeasures, laughOpening } from "./laugh-opening.ts";
import { teethAndTongue } from "./teeth.ts";

const { exp, max } = Math;

/** Глубже этого места рот не вырезан. */
const back = 0.165;

/** С этой доли видно только нутро рта, а кожи уже нет. */
const behindLips = 0.99;

const lipRed = rgb("#b5432f");
const mouthRed = rgb("#5c1613");
const mouthDark = rgb("#16050a");

/**
 * Радостная улыбка: приоткрытый рот с зубами. Он вырезан в лице, а сомкнутый рот, с которым гном ходит
 * почти всегда, лежит поверх отдельным куском. `skull` это череп без носа и ушей, а `lipZ` говорит, где
 * проходит поверхность лица у губ.
 */
export function laughing(measures: LaughMeasures, skull: Shape, lipZ: number) {
  const opening = laughOpening(measures);
  const { mouth } = opening;

  /** Вырезает рот в лице. `toFace` это расстояние до лица без рта. Губы чуть приподняты. */
  function carve(toFace: number, x: number, y: number, z: number): number {
    const toMouth = mouth(x, y);
    if (toMouth > 0.05) return toFace;
    const lips = 0.003 * exp(-(((toMouth - 0.004) / 0.007) ** 2));
    return smax(toFace - lips, -max(toMouth, back - z), 0.007);
  }

  /** Насколько точка видна как нутро рта: 1 внутри и 0 на коже. `depth` это глубина под лицом. */
  const insideMouth = ({ x, y }: Spot, depth: number) =>
    step(0.002, 0.007, depth) * step(0.012, 0.004, mouth(x, y));

  /** Красит губы и рот изнутри. */
  function paintMouth(paint: Paint, spot: Spot, depth: number) {
    const toMouth = mouth(spot.x, spot.y);
    if (toMouth > 0.05) return;
    const inside = insideMouth(spot, depth);
    over(paint, lipRed, exp(-(((toMouth - 0.007) / 0.0085) ** 2)) * 0.55);
    over(paint, mouthRed, inside);
    over(paint, mouthDark, step(0.012, 0.075, depth) * inside * 0.9);
    if (inside < behindLips) return;
    paint.rough = 0.5;
    paint.metal = 0;
  }

  /** Кожи в этой точке уже нет, видно только нутро рта. */
  const isBehindLips = (spot: Spot, depth: number) => insideMouth(spot, depth) >= behindLips;

  return {
    mouth,
    carve,
    paintMouth,
    isBehindLips,
    part: teethAndTongue(opening, skull, lipZ),
  };
}
