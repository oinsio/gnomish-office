import { smin } from "../../build/geometry/blend.ts";
import { step } from "../../build/geometry/numbers.ts";
import { capsule, ellipsoid } from "../../build/geometry/solids.ts";
import type { Piece, Shape, Vector } from "../../build/model-description.ts";
import { type Color, cloth, DARK_LEATHER, leather, over, rgb, stitch, THREAD } from "../paint.ts";
import { BELT, belt, crease } from "./figure.ts";
import type { Figure } from "./kinds.ts";

const { abs, atan2, exp } = Math;

/** Как далеко от середины стоит нога. */
const legAside = 0.155;

/** Толщина ноги: бедро, нога у колена и напуск штанов над сапогом. */
export type LegMeasures = { hip: number; knee: number; cuff: Vector };

function trousersShape(waist: number, { hip, knee, cuff }: LegMeasures): Shape {
  const hips = ellipsoid([0, 0.86, 0], [waist * 0.98, 0.13, waist * 0.84]);
  const leg = capsule([0.118, 0.86, -0.005], [legAside, 0.5, 0.008], hip, knee);
  const overBoot = ellipsoid([legAside + 0.004, 0.415, -0.004], cuff);
  return (x, y, z) => {
    const aside = abs(x);
    const toLeg = smin(leg(aside, y, z), overBoot(aside, y, z), 0.06);
    return (
      smin(hips(x, y, z), toLeg, 0.05) -
      0.011 * crease(y + aside * 0.35, x * 1.5, z * 1.5, 10) * step(0.88, 0.7, y) -
      0.007 * crease(y - aside * 0.5, x, z, 17) * step(0.56, 0.44, y)
    );
  };
}

export function trousers({ waist }: Figure, legs: LegMeasures, code: string): Piece {
  const color = rgb(code);
  const seam = color.map((value) => value * 0.45) as Color;
  return {
    name: "штаны",
    node: "Body",
    shape: trousersShape(waist, legs),
    min: [-0.34, 0.3, -0.26],
    max: [0.34, 1.02, 0.26],
    step: 0.0105,
    triangleCount: 2400,
    detail: 0.75,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      cloth(paint, spot, color);
      // Шов идёт по внешней стороне ноги.
      const isOnSeam = y < 0.75 && abs(x) > legAside;
      if (isOnSeam) over(paint, seam, exp(-((z + 0.01) ** 2) / 0.000012) * 0.6);
    },
  };
}

export const beltPiece = (figure: Figure): Piece => ({
  name: "ремень",
  node: "Body",
  shape: belt(figure),
  min: [-0.34, 0.86, -0.34],
  max: [0.34, 1.01, 0.38],
  step: 0.0078,
  triangleCount: 1300,
  detail: 1,
  paintSpot: (spot, paint) => {
    const { x, y, z } = spot;
    leather(paint, spot, DARK_LEATHER);
    over(paint, THREAD, stitch(abs(y - BELT - z * 0.05) - 0.042, atan2(x, z) * 0.25) * 0.6);
  },
});
