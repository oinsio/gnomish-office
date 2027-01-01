import { smin } from "../../build/geometry/blend.ts";
import { step } from "../../build/geometry/numbers.ts";
import type { Shape } from "../../build/model-description.ts";
import { ear } from "./ear.ts";
import { eye } from "./eye.ts";
import { face, toMouth } from "./face-shape.ts";

const { abs, exp } = Math;

/** Голова с ушами и глазницами, но без линии рта. */
export const headShape: Shape = (x, y, z) => {
  const aside = abs(x);
  const distance = smin(face(x, y, z), ear(aside, y, z), 0.03);
  return z > 0.1 ? eye.lids(distance, aside, y, z) : distance;
};

/** Голова, на которой прорезаны рот и ноздри. */
export const headWithMouth: Shape = (x, y, z) => {
  const distance = headShape(x, y, z);
  if (z <= 0.3) return distance;
  const mouth = toMouth(x, y);
  const lips = 0.0065 * exp((-mouth * mouth) / 0.000016) * step(0.6, 0.55, y);
  const nostrils = 0.004 * exp(-((abs(x) - 0.0125) ** 2 / 0.00002 + (y - 0.566) ** 2 / 0.000012));
  return distance + lips + nostrils;
};
