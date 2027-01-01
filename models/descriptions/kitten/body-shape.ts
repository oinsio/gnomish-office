import { smax, smin } from "../../build/geometry/blend.ts";
import { capsule, ellipsoid } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { tailShape } from "./tail.ts";

const { abs, min } = Math;

/** Где стоит лапа. */
type Paw = { x: number; z: number };

export const frontPaw: Paw = { x: 0.102, z: 0.155 };
export const backPaw: Paw = { x: 0.116, z: -0.178 };

const toePlaces = [
  [-0.036, 0.04],
  [-0.0125, 0.056],
  [0.0125, 0.056],
  [0.036, 0.04],
] as const;

function pawShape({ x: pawX, z: pawZ }: Paw): Shape {
  const foot = ellipsoid([pawX, 0.044, pawZ], [0.054, 0.044, 0.066]);
  const toes = toePlaces.map(([aside, ahead]) =>
    ellipsoid([pawX + aside, 0.03, pawZ + ahead], [0.0165, 0.026, 0.026]),
  );
  return (x, y, z) =>
    toes.reduce((distance, toe) => smin(distance, toe(x, y, z), 0.012), foot(x, y, z));
}

const frontLeg = capsule([0.093, 0.27, 0.12], [0.1, 0.075, 0.135], 0.062, 0.045);
const frontFoot = pawShape(frontPaw);
const thigh = ellipsoid([0.1, 0.235, -0.175], [0.072, 0.108, 0.112]);
const shin = capsule([0.112, 0.17, -0.19], [0.115, 0.095, -0.21], 0.055, 0.043);
const backFoot = pawShape(backPaw);

const legs: Shape = (x, y, z) => {
  const aside = abs(x);
  const front = smin(frontLeg(aside, y, z), frontFoot(aside, y, z), 0.03);
  const back = smin(thigh(aside, y, z), shin(aside, y, z), 0.05);
  return min(front, smin(back, backFoot(aside, y, z), 0.03));
};

const barrel = ellipsoid([0, 0.315, -0.055], [0.148, 0.128, 0.235]);
const breast = ellipsoid([0, 0.325, 0.115], [0.125, 0.138, 0.105]);
const neck = capsule([0, 0.38, 0.105], [0, 0.52, 0.14], 0.105, 0.12);

const torso: Shape = (x, y, z) =>
  smin(smin(barrel(x, y, z), breast(x, y, z), 0.08), neck(x, y, z), 0.07);

/** Туловище с лапами и хвостом. Снизу оно срезано полом. */
export const bodyShape: Shape = (x, y, z) => {
  const standing = smin(torso(x, y, z), legs(x, y, z), 0.05);
  return smax(smin(standing, tailShape(x, y, z), 0.035), 0.0015 - y, 0.012);
};
