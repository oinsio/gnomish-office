import { smax } from "../../build/geometry/blend.ts";
import { noise } from "../../build/geometry/noise.ts";
import { clamp, step } from "../../build/geometry/numbers.ts";
import type { Piece } from "../../build/model-description.ts";
import { over, paintBrass, put, rgb } from "../paint.ts";
import type { HeadShape } from "./head-shape.ts";
import { NECK } from "./knots.ts";
import { beardRingName } from "./piece-names.ts";

const { atan2, sin } = Math;

/**
 * Подложка волос. Она уходит вместе с причёской, а у самого гнома только затеняет кожу. `fullness`
 * говорит, насколько она толще там, где волосы растут.
 */
export function hairCap({ skull, hairline }: HeadShape, fullness: number): Piece {
  return {
    name: "волосы у корней",
    node: "Hair",
    under: true,
    shape: (x, y, z) => {
      const angle = atan2(x, z + 0.02);
      const above = hairline(x, y, z);
      const surface = skull(x, y, z) - 0.017 - fullness * step(0, 0.16, above);
      return smax(surface, -above - 0.004 * sin(angle * 38) - 0.004 * sin(angle * 61), 0.03);
    },
    min: [-0.42, NECK - 0.05, -0.45],
    max: [0.42, NECK + 0.78, 0.36],
    step: 0.0105,
    triangleCount: 1445,
    detail: 0.7,
    bendLimit: 0.6,
    // Места на картинке у подложки нет, поэтому красить нечего.
    paintSpot: () => {},
  };
}

/** Основа бороды, на которой растут пряди, и кольцо на ней. `top` это её верхний край. */
export function beardPieces({ beard }: HeadShape, top: number): Piece[] {
  if (!beard) return [];
  const { shape, node, low, ring } = beard;
  const [light, dark] = beard.tones.map(rgb) as [ReturnType<typeof rgb>, ReturnType<typeof rgb>];
  const base: Piece = {
    name: "основа бороды",
    node,
    shape,
    relief: (x, y, z) =>
      shape(x, y, z) + 0.003 * sin(atan2(x, z) * 70 + noise(x * 12, y * 12, z * 12) * 5),
    min: [-0.36, low, -0.08],
    max: [0.36, top, 0.42],
    step: 0.0105,
    triangleCount: 900,
    detail: 0.7,
    soft: true,
    paintSpot: ({ x, y, z }, paint) => {
      put(paint, light);
      over(paint, dark, clamp(0.35 - noise(atan2(x, z) * 24, y * 6, 1) * 0.5));
      paint.rough = 0.7;
    },
  };
  if (!ring) return [base];
  return [
    base,
    {
      ...ring,
      name: beardRingName,
      node: "Beard",
      keep: true,
      paintSpot: paintBrass,
    },
  ];
}
