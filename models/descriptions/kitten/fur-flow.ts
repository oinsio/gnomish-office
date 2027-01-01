import { noise } from "../../build/geometry/noise.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { length, unit } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { ear, earFrame } from "./ear.ts";
import { noseHeight } from "./face-shape.ts";
import { TAIL, tailAt, tailDirection } from "./tail.ts";

const { abs, atan2, max, min, sin } = Math;

/** Имя куска с головой. На ней шерсть лежит иначе, чем на туловище. */
export const headPiece = "голова";
export const bodyPiece = "туловище";

/** На голове шерсть лежит от носа, а на ушах к их кончикам. */
function headFlow(x: number, y: number, z: number): Vector {
  if (ear(abs(x), y, z) < 0.012 && y > 0.74) {
    const [aside, up, forward] = earFrame.direct(0, 1, 0);
    return [x > 0 ? aside : -aside, up, forward];
  }
  const back = step(0.12, -0.08, z);
  return unit([
    x * mix(1, 0.4, back),
    mix(y - noseHeight + 0.02 * sin(x * 20), -0.35, back),
    mix(min(0, z - 0.42) * 0.55, -0.12, back),
  ]);
}

/** На туловище шерсть лежит от плеч к хвосту, на лапах вниз, а на хвосте к кончику. */
function bodyFlow(x: number, y: number, z: number): Vector {
  const { distance, share } = tailAt(x, y, z);
  if (share > 0.04 && distance < 0.08) return tailDirection(share);
  const low = step(0.27, 0.17, y);
  const front = step(0.1, 0.2, z) * step(0.1, 0.22, y);
  return unit([
    x * 0.9 * front,
    mix(-0.28 - 0.5 * step(0.36, 0.24, y), -1, max(low, front)),
    mix(mix(-1, -0.12, low), 0.16, front),
  ]);
}

/** Куда лежит шерсть в точке куска. */
export const flow = (piece: string, [x, y, z]: Vector): Vector =>
  piece === headPiece ? headFlow(x, y, z) : bodyFlow(x, y, z);

const headHairs: Shape = (x, y, z) => {
  const angle = atan2(x, y - 0.56);
  const radius = length([x, y - 0.56, (z - 0.4) * 0.8]);
  return noise(angle * 15, radius * 11, 3) * 0.55 + noise(angle * 34, radius * 17, 8) * 0.45;
};

const legHairs: Shape = (x, y, z) => {
  const legZ = z > -0.02 ? 0.133 : -0.187;
  const angle = atan2(abs(x) - 0.1, z - legZ);
  return noise(angle * 7, y * 22, 4) * 0.5 + noise(angle * 16, y * 34, 9) * 0.5;
};

const bodyHairs: Shape = (x, y, z) => {
  const { distance, share } = tailAt(x, y, z);
  if (share > 0.05 && distance < 0.09) {
    const [, middleY, middleZ] = TAIL(share);
    const angle = atan2(x, (y - middleY) * 0.8 - (z - middleZ) * 0.6);
    return noise(angle * 5, share * 16, 2) * 0.55 + noise(angle * 11, share * 26, 5) * 0.45;
  }
  if (step(0.24, 0.16, y) > 0.5) return legHairs(x, y, z);
  const angle = atan2(x, y - 0.3);
  return noise(angle * 9, z * 15, 6) * 0.55 + noise(angle * 20, z * 24, 1) * 0.45;
};

/** Волоски: тонкие чёрточки, вытянутые вдоль шерсти. Отдаёт число от -1 до 1. */
export const hairsOf = (piece: string): Shape => (piece === headPiece ? headHairs : bodyHairs);
