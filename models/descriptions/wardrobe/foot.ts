// Ступня и подошва. Они у всех гномов одинаковые, поэтому любая пара ботинок подходит любому гному.

import { cut, smin } from "../../build/geometry/blend.ts";
import { box, capsule, ellipsoid, strip } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { LEG_ASIDE } from "../gnomes/figure.ts";

const { abs, floor, max, min, sqrt } = Math;

const instep = capsule(
  [LEG_ASIDE + 0.004, 0.105, -0.045],
  [LEG_ASIDE + 0.012, 0.1, 0.15],
  0.092,
  0.108,
);
const toe = ellipsoid([LEG_ASIDE + 0.014, 0.105, 0.185], [0.122, 0.098, 0.125]);
const ankle = capsule([LEG_ASIDE, 0.12, -0.035], [LEG_ASIDE, 0.345, -0.012], 0.092, 0.1);

/** Ступня в ботинке. Снизу она срезана, потому что там подошва. */
export const foot: Shape = (x, y, z) => {
  const front = smin(instep(x, y, z), toe(x, y, z), 0.06);
  return cut(smin(front, ankle(x, y, z), 0.07), y - 0.035, 0.012);
};

const soleMiddle = capsule(
  [LEG_ASIDE + 0.004, 0, -0.05],
  [LEG_ASIDE + 0.012, 0, 0.15],
  0.108,
  0.122,
);
const soleToe = ellipsoid([LEG_ASIDE + 0.014, 0, 0.187], [0.137, 0.1, 0.14]);
const solePlate = strip(0.029, 0.029, 0.007);
/** Выемка перед каблуком. */
const arch = box([LEG_ASIDE, 0, 0.03], [0.2, 0.02, 0.03], 0.004);
/** Расстояние между канавками подошвы. */
const grooveStep = 0.052;

export const sole: Shape = (x, y, z) => {
  const toEdge = min(soleMiddle(x, 0, z), soleToe(x, 0, z));
  const withArch = cut(solePlate(y, toEdge), arch(x, y, z), 0.008);
  const alongGroove = z - floor(z / grooveStep + 0.5) * grooveStep;
  const groove = max(abs(alongGroove) - 0.0085, y - 0.021, -(toEdge + 0.024));
  return cut(withArch, groove, 0.004);
};

/** Расстояние до оси голени. */
export const fromLeg = (x: number, z: number) => sqrt((x - LEG_ASIDE) ** 2 + (z + 0.01) ** 2);
