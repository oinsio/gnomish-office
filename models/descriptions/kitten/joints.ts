import type { Vector } from "../../build/model-description.ts";
import { BENDS, TAIL, tailBone } from "./tail.ts";

// Мерки те же, что у гномов: X идёт влево от котёнка, Y вверх, Z вперёд, а рост с ушами около единицы.

/** Суставы левой стороны. Правые стоят напротив. */
const paired: Record<string, Vector> = {
  Ear: [0.165, 0.8, 0.14],
  FrontUpperLeg: [0.1, 0.25, 0.133],
  FrontLowerLeg: [0.1, 0.108, 0.133],
  BackUpperLeg: [0.113, 0.25, -0.187],
  BackLowerLeg: [0.113, 0.108, -0.187],
};

/** Где стоят суставы. По ним двигается скелет, а лепка повторяет их места. */
export const JOINTS: Record<string, Vector> = {
  Root: [0, 0, 0],
  Hips: [0, 0.29, -0.178],
  Waist: [0, 0.29, -0.09],
  Spine: [0, 0.29, 0],
  Chest: [0, 0.29, 0.09],
  Neck: [0, 0.37, 0.124],
  Head: [0, 0.45, 0.142],
  ...Object.fromEntries(
    Object.entries(paired).flatMap(([name, [x, y, z]]) => [
      [`${name}_L`, [x, y, z]],
      [`${name}_R`, [-x, y, z]],
    ]),
  ),
  ...Object.fromEntries(BENDS.map((share, index) => [tailBone(index), TAIL(share)])),
};

/** Места на спине стоящего котёнка, которые целиком ведёт одна кость. */
export const BACK = { Hips: -0.19, Waist: -0.09, Spine: 0.01, Chest: 0.11 };

/** Середина головы. */
export const HEAD: Vector = [0, 0.63, 0.165];
