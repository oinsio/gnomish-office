import { clamp, step } from "../../build/geometry/numbers.ts";
import type { BoneShare, Vector } from "../../build/model-description.ts";
import { earFrame } from "./ear.ts";
import { headPiece } from "./fur-flow.ts";
import { BACK } from "./joints.ts";
import { lidPiece } from "./kitten.ts";
import { BENDS, tailAt, tailBone } from "./tail.ts";

const { abs } = Math;

function weighHead([x, y, z]: Vector, suffix: string): BoneShare[] {
  const { X: across, Y: along, Z: ahead } = earFrame.at(abs(x), y, z);
  const ear =
    step(-0.01, 0.07, along) * step(0.13, 0.09, abs(across)) * step(0.1, 0.05, abs(ahead));
  return [
    [`Ear${suffix}`, ear],
    ["Head", 1 - ear],
  ];
}

/** Хвост делят соседние косточки, а у крестца ещё и таз. */
function weighTail(share: number, tail: number): BoneShare[] {
  /** Насколько точка дальше сустава номер `joint`. */
  const past = (joint: number) => {
    if (joint < 1) return 1;
    const bend = BENDS[joint];
    return bend === undefined ? 0 : step(bend - 0.075, bend + 0.075, share);
  };
  return [
    ...BENDS.map(
      (_, index): BoneShare => [tailBone(index), tail * (past(index) - past(index + 1))],
    ),
    ["Hips", 1 - tail],
  ];
}

/** Туловище делят лапы, шея и четыре кости спины. `tail` это доля, которую уже забрал хвост. */
function weighTorso([x, y, z]: Vector, suffix: string, tail: number): BoneShare[] {
  const between = (from: number, to: number) => clamp((z - from) / (to - from));
  const isFront = z > -0.03;
  const front = between(BACK.Waist, BACK.Spine);
  const waist = between(BACK.Hips, BACK.Waist);
  const chest = between(BACK.Spine, BACK.Chest);
  const legZ = isFront ? 0.133 : -0.187;
  const leg = step(0.3, 0.19, y) * step(0.02, 0.06, abs(x)) * step(0.15, 0.09, abs(z - legZ));
  const knee = step(0.145, 0.07, y);
  const neck = step(0.38, 0.47, y) * step(0.0, 0.08, z);
  const back = (1 - leg) * (1 - tail);
  const legBone = isFront ? "Front" : "Back";
  return [
    [`${legBone}UpperLeg${suffix}`, leg * (1 - knee) * (1 - tail)],
    [`${legBone}LowerLeg${suffix}`, leg * knee * (1 - tail)],
    ["Neck", back * neck],
    ["Spine", back * (1 - neck) * front * (1 - chest)],
    ["Chest", back * (1 - neck) * front * chest],
    ["Hips", back * (1 - neck) * (1 - front) * (1 - waist)],
    ["Waist", back * (1 - neck) * (1 - front) * waist],
    [tailBone(0), tail],
  ];
}

/**
 * Какие кости ведут точку котёнка. `side` называет сторону у парного куска: 1 слева, -1 справа. Без
 * него сторону видно по самой точке.
 */
export function weighKitten(piece: string, point: Vector, side: number | undefined): BoneShare[] {
  const [x, y, z] = point;
  const suffix = (side ?? (x >= 0 ? 1 : -1)) > 0 ? "_L" : "_R";
  if (piece === lidPiece) return [[`Lid${suffix}`, 1]];
  if (piece === headPiece) return weighHead(point, suffix);
  const { distance, share } = tailAt(x, y, z);
  const tail = step(-0.01, 0.1, share) * step(0.16, 0.08, distance);
  if (tail > 0.999 || z < -0.3) return weighTail(share, tail);
  return weighTorso(point, suffix, tail);
}
