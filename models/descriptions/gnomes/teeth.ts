import { clamp, step } from "../../build/geometry/numbers.ts";
import { ellipsoid, strip } from "../../build/geometry/solids.ts";
import type { Paint, Piece, Shape, Spot } from "../../build/model-description.ts";
import { over, put, rgb } from "../paint.ts";
import type { LaughOpening } from "./laugh-opening.ts";
import { nearest } from "./nearest.ts";

const { abs, exp, floor, max } = Math;

const toothWidth = 0.0265;

const toothWhite = rgb("#fffaf0");
const toothGap = rgb("#c9ae92");
const gum = rgb("#c98f78");
const tongueRed = rgb("#d8524a");
const tongueFold = rgb("#8a2224");
const tongueLight = rgb("#ff9a86");

/** Расстояние до ближайшей щели между зубами. Середина рта попадает между двумя зубами. */
function toToothGap(x: number): number {
  const place = x - toothWidth / 2;
  return abs(place / toothWidth - floor(place / toothWidth + 0.5)) * toothWidth;
}

function paintTooth(paint: Paint, x: number, aboveLip: number) {
  put(paint, toothWhite);
  over(paint, toothGap, exp(-((toToothGap(x) / 0.0014) ** 2)) * 0.4);
  over(paint, gum, step(-0.004, 0.008, aboveLip) * 0.6);
  paint.rough = 0.28;
}

function paintTongue(paint: Paint, { x, normal }: Spot) {
  put(paint, tongueRed);
  over(paint, tongueFold, exp(-((x / 0.005) ** 2)) * 0.5);
  over(paint, tongueLight, clamp(normal[1]) * 0.25);
  paint.rough = 0.35;
}

/** Верхний ряд зубов повторяет изгиб черепа и прячется под верхней губой. */
function upperTeeth({ half, top }: LaughOpening, skull: Shape): Shape {
  const row = strip(-0.0165, 0.0065, 0.003);
  return (x, y, z) => {
    const lip = top(x);
    const toEdge = max(
      y - lip - 0.012,
      lip - 0.043 * (1 - 0.4 * (x / half) ** 2) - y,
      abs(x) - half + 0.004,
    );
    return row(skull(x, y, z), toEdge);
  };
}

/** Зубы и язык в приоткрытом рту. */
export function teethAndTongue(opening: LaughOpening, skull: Shape, lipZ: number): Piece {
  const { half, corner, low, top } = opening;
  const teeth = upperTeeth(opening, skull);
  const tongue = ellipsoid([0, low + 0.014, lipZ - 0.088], [0.062, 0.024, 0.052]);

  return {
    name: "зубы и язык",
    node: "Head",
    keep: true,
    // Без `soft`, потому что у кожи тень тёплая, а зубы от неё желтеют.
    dim: 0.86,
    shape: nearest(teeth, tongue),
    relief: nearest(
      (x, y, z) => teeth(x, y, z) + 0.0022 * exp(-((toToothGap(x) / 0.0016) ** 2)),
      (x, y, z) => tongue(x, y, z) + 0.004 * exp(-((x / 0.006) ** 2)),
    ),
    min: [-half - 0.01, low - 0.02, 0.14],
    max: [half + 0.01, corner + 0.02, lipZ + 0.03],
    step: 0.0045,
    triangleCount: 1100,
    detail: 1.4,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      paint.metal = 0;
      if (teeth(x, y, z) < tongue(x, y, z)) paintTooth(paint, x, y - top(x));
      else paintTongue(paint, spot);
    },
  };
}
