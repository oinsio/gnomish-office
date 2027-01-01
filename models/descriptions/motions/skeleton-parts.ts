import type { Bone, Motion, Track, Vector } from "../../build/model-description.ts";
import { boneNumber } from "../../build/skeleton/pose.ts";
import type { Rotation } from "../../build/skeleton/rotations.ts";
import type { GnomeKind } from "../gnomes/kinds.ts";

/** Гном и точки его бороды, по которым движения отводят её от рук. У короткой бороды точек нет. */
export type BeardedGnome = GnomeKind & { beard?: Vector[] };

/** Кость скелета гнома или котёнка. */
export type JointBone = Bone & { place: Vector; rotation: Rotation };

/** Дорожка, числа которой уже округлены так, как их запишут в файл. */
export type RoundedTrack = Track & { times: Float32Array; values: Float32Array };

/** Движение гнома. Разовое, например прыжок, не начинается заново само. */
export type GnomeMotion = { name: string; tracks: RoundedTrack[]; isOnce?: boolean };

export type Skeleton = { bones: Bone[]; clips: Motion[] };

/** Сторона тела: окончание имени кости и знак оси X. */
export type Side = { suffix: "l" | "r"; sign: 1 | -1 };
export const SIDES: Side[] = [
  { suffix: "l", sign: 1 },
  { suffix: "r", sign: -1 },
];

/** Кость по имени. Скелет собран здесь же, поэтому без неё описание содержит ошибку. */
export function boneNamed(bones: JointBone[], name: string): JointBone {
  const bone = bones[boneNumber(bones, name)];
  if (!bone) throw new Error(`в скелете нет кости ${name}`);
  return bone;
}

/** Повторяет ли дорожка положение кости в покое. Такая ничего не двигает. */
export function isStill({ path, values }: RoundedTrack, { place, rotation }: JointBone): boolean {
  const rest = path === "rotation" ? rotation : place;
  return values.every((value, at) => Math.abs(value - (rest[at % rest.length] as number)) < 1e-5);
}
