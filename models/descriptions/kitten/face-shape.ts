import { smin } from "../../build/geometry/blend.ts";
import { capsule, ellipsoid, sphere } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";

const { abs, max, min, sqrt } = Math;

/** Высота кончика носа. */
export const noseHeight = 0.566;

const crown = ellipsoid([0, 0.645, 0.155], [0.278, 0.225, 0.232]);
const cheek = ellipsoid([0.135, 0.555, 0.2], [0.15, 0.118, 0.16]);
const forehead = capsule([0, 0.6, 0.35], [0, 0.68, 0.3], 0.05, 0.06);

/** Голова без носа и ушей. */
export const skull: Shape = (x, y, z) =>
  smin(smin(crown(x, y, z), cheek(abs(x), y, z), 0.12), forehead(x, y, z), 0.09);

const whiskerPad = ellipsoid([0.036, 0.53, 0.392], [0.054, 0.044, 0.054]);
const noseBridge = capsule([0, 0.575, 0.4], [0, 0.65, 0.34], 0.03, 0.04);
const chin = ellipsoid([0, 0.487, 0.372], [0.046, 0.032, 0.045]);

/** Носогубная часть: подушечки усов, спинка носа и подбородок. */
const muzzle: Shape = (x, y, z) =>
  smin(smin(whiskerPad(abs(x), y, z), noseBridge(x, y, z), 0.05), chin(x, y, z), 0.022);

const noseTip = ellipsoid([0, 0.57, 0.44], [0.026, 0.014, 0.016]);
const nostril = sphere([0.011, 0.571, 0.442], 0.012);

export const nose: Shape = (x, y, z) => smin(noseTip(x, y, z), nostril(abs(x), y, z), 0.012);

export const face: Shape = (x, y, z) =>
  smin(smin(skull(x, y, z), muzzle(x, y, z), 0.045), nose(x, y, z), 0.012);

/** Расстояние до линии рта. Она идёт от носа вниз, а потом двумя дугами к щекам. */
export function toMouth(x: number, y: number): number {
  const aside = abs(x);
  const toArc = y - 0.512 - 7 * (aside - 0.03) ** 2;
  const pastCorner = max(0, aside - 0.062);
  return min(max(aside, y - 0.556, 0.516 - y), sqrt(toArc * toArc + pastCorner ** 2));
}
