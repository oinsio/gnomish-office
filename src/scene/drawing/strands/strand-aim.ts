import { MathUtils, Quaternion, Vector3 } from "three";
import { ArmSegment, type StrandManner } from "../../catalog/hair-strands.ts";
import { type BodyPart, type BodyPose, pushOut, shareOverArm } from "./body-parts.ts";
import { type Link, type Strand, shareIn } from "./strand.ts";

/** Тяжесть. Мерка подобрана так, чтобы коса висела, а не парила. */
const weight = 14;
/** Сильнее этого наклон головы вес пряди не меняет. */
const strongestLean = 0.6;
/** Как быстро прядь отходит от руки, возвращается к середине и снова ложится на грудь. */
const yielding = { away: 7, aside: 0.5, down: 3 };
/** Какая часть сдвига достаётся следующему звену и дальше какого расстояния прядь не отодвинуть. */
const shifted = { next: 0.92, farthest: 0.3 };
/** Насколько верх руки отодвигает прядь вперёд, даже если рука опущена. */
const beforeUpperArm = 0.4;
/** Насколько важна подсказка, в какую сторону обходить руку и тело. */
const hint = { arm: 1.2, body: 1 };
/** Столько раз прядь обходит все части рук: выйдя из одной, она может попасть в другую. */
const armRounds = 3;
// Пряди считаются каждый кадр, поэтому векторы для расчёта созданы один раз.
const ownPlace = new Vector3();
const onChest = new Vector3();
const way = new Vector3();
const offset = new Vector3();
const ownShift = new Vector3();
const homeward = new Quaternion();

/** Куда прядь отойдёт от этой части руки. */
function wayAroundArm(part: BodyPart, pose: BodyPose, onBack: boolean) {
  if (onBack) return way.copy(pose.ahead).negate().normalize();
  const over = shareOverArm(part, pose.left);
  const isUpper = part.arm?.segment === ArmSegment.upper;
  way.copy(pose.ahead).multiplyScalar(isUpper ? beforeUpperArm + over : over);
  return way.addScaledVector(pose.left, -(part.arm?.side ?? 0) * (1 - over)).normalize();
}

/** Сдвигает место звена в сторону от рук. */
function avoidArms(link: Link, { onBack, thickness }: StrandManner, pose: BodyPose) {
  const { parts, size } = pose;
  for (let round = 0; round < armRounds; round += 1) {
    for (const part of parts) {
      if (!part.arm) continue;
      pushOut(link.to, part, {
        reach: (part.radius + thickness) * size,
        way: wayAroundArm(part, pose, onBack),
        share: hint.arm,
        isLevel: true,
      });
    }
  }
}

/**
 * Запоминает сдвиг звена от рук. Отодвигается прядь быстро, а возвращается медленно. Поэтому она не
 * прыгает за каждым взмахом.
 */
function rememberShift({ aside }: Link, shift: Vector3, { pose, seconds }: Aim) {
  const { size, turn } = pose;
  ownShift.copy(shift).divideScalar(size).applyQuaternion(homeward.copy(turn).invert());
  const isLeaving = ownShift.length() > aside.length();
  const { away, aside: back, down } = yielding;
  aside.x = MathUtils.lerp(aside.x, ownShift.x, shareIn(isLeaving ? away : back, seconds));
  aside.z = MathUtils.lerp(aside.z, ownShift.z, shareIn(isLeaving ? away : down, seconds));
}

/** Где звено висело бы, если бы рук не было. */
function findPlace({ rest, lying }: Link, { head, chest }: BodyPose) {
  ownPlace.copy(rest).applyMatrix4(head);
  return ownPlace.lerp(onChest.copy(rest).applyMatrix4(chest), lying);
}

function weigh(link: Link, { headUp, chestUp, size }: BodyPose) {
  link.load.copy(headUp).lerp(chestUp, link.lying);
  link.load.y -= 1;
  link.load.clampLength(0, strongestLean).multiplyScalar(weight * size);
}

/**
 * Ведёт звено от его места в обход рук. Сдвиг `hang` достался ему от звена выше, и здесь он меняется на
 * сдвиг для следующего.
 */
function yieldToArms(link: Link, place: Vector3, hang: Vector3, aim: Aim) {
  const { manner, pose } = aim;
  const { size, turn } = pose;
  link.to.copy(place).add(hang);
  avoidArms(link, manner, pose);
  offset
    .copy(link.to)
    .sub(place)
    .setY(0)
    .clampLength(0, shifted.farthest * size);
  // Низ пряди свисает с её верха, поэтому сдвигается вместе с ним.
  hang.copy(offset).multiplyScalar(shifted.next);
  rememberShift(link, offset, aim);
  link.to.copy(place).add(offset.copy(link.aside).applyQuaternion(turn).multiplyScalar(size));
}

/** Кладёт звено на грудь или спину, если его место оказалось внутри тела. */
function layOnBody(link: Link, { manner, pose }: Aim) {
  way.copy(pose.ahead).multiplyScalar(manner.onBack ? -1 : 1);
  for (const part of pose.parts) {
    if (part.arm) continue;
    const reach = (part.radius + manner.thickness) * pose.size;
    pushOut(link.to, part, { reach, way, share: hint.body });
  }
}

/** Возвращает звену его длину. Поэтому прядь, которая обходит руку, внизу чуть короче. */
function keepLength(link: Link, above: Link, size: number) {
  offset.copy(link.to).sub(above.to).normalize();
  link.to.copy(above.to).addScaledVector(offset, link.length * size);
  // Вес не сжимает прядь вдоль неё самой, иначе кончик складывается пополам.
  link.load.addScaledVector(offset, Math.max(0, -link.load.dot(offset)));
}

/** Что нужно знать, чтобы решить, куда прядь ляжет. */
type Aim = { manner: StrandManner; pose: BodyPose; seconds: number | undefined };

/** Решает, куда прядь хочет лечь. Если её место занято рукой, она ложится рядом. */
export function aimStrand({ links, manner }: Strand, pose: BodyPose, seconds: number | undefined) {
  const aim = { manner, pose, seconds };
  const hang = new Vector3();
  for (const [index, link] of links.entries()) {
    const place = findPlace(link, pose);
    weigh(link, pose);
    link.to.copy(place);
    const above = links[index - 1];
    if (!above) continue;
    yieldToArms(link, place, hang, aim);
    layOnBody(link, aim);
    keepLength(link, above, pose.size);
  }
}
