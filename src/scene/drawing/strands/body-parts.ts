import { type Bone, MathUtils, Matrix4, Quaternion, type Skeleton, Vector3 } from "three";
import { ArmSegment, type HairStrands, type Limb } from "../../catalog/hair-strands.ts";
import { findBone } from "../part-names.ts";

/** Округлая часть тела там, где она сейчас. */
export type BodyPart = {
  radius: number;
  arm: Limb["arm"];
  from: Vector3;
  to: Vector3;
  /** Где она была в прошлом кадре. */
  before: { from: Vector3; to: Vector3 };
};

/** Кость и то, как она сдвинула всё, что к ней привязано. */
type Frame = { bone: Bone; bind: Matrix4; moved: Matrix4 };

function createFrame(skeleton: Skeleton, name: string): Frame {
  const bone = findBone(skeleton, name);
  const bind = skeleton.boneInverses[skeleton.bones.indexOf(bone)];
  if (!bind) throw new Error(`У кости ${name} нет исходного положения`);
  return { bone, bind, moved: new Matrix4() };
}

const up = new Vector3(0, 1, 0);
const ahead = new Vector3(0, 0, 1);
const left = new Vector3(1, 0, 0);
const rotation = new Matrix4();

/** Положение тела гнома: голова, грудь и части, об которые волосы не проходят. */
export function createBodyPose(skeleton: Skeleton, { head, chest, body }: HairStrands) {
  const names = new Set([head, chest, ...body.flatMap(({ from, to }) => [from.bone, to.bone])]);
  const frames = new Map([...names].map((name) => [name, createFrame(skeleton, name)]));
  const frameOf = (name: string) => frames.get(name) as Frame;
  const headFrame = frameOf(head);
  const chestFrame = frameOf(chest);
  const parts: BodyPart[] = body.map(({ radius, arm }) => ({
    radius,
    arm,
    from: new Vector3(),
    to: new Vector3(),
    before: { from: new Vector3(), to: new Vector3() },
  }));
  const pose = {
    parts,
    head: headFrame.moved,
    chest: chestFrame.moved,
    /** Во сколько раз гном в зале больше, чем при лепке. */
    size: 1,
    headUp: new Vector3(),
    chestUp: new Vector3(),
    /** Куда смотрит грудь и где у неё левая сторона. */
    ahead: new Vector3(0, 0, 1),
    left: new Vector3(1, 0, 0),
    turn: new Quaternion(),
  };

  /** Запоминает прежнее положение частей и узнаёт новое. */
  function read() {
    skeleton.bones[0]?.updateWorldMatrix(true, true);
    for (const { bone, bind, moved } of frames.values()) {
      moved.multiplyMatrices(bone.matrixWorld, bind);
    }
    pose.size = headFrame.moved.getMaxScaleOnAxis();
    pose.headUp.copy(up).transformDirection(headFrame.moved);
    pose.chestUp.copy(up).transformDirection(chestFrame.moved);
    pose.ahead.copy(ahead).transformDirection(chestFrame.moved);
    pose.left.copy(left).transformDirection(chestFrame.moved);
    pose.turn.setFromRotationMatrix(rotation.extractRotation(chestFrame.moved));
    for (const [index, { from, to }] of body.entries()) {
      const part = parts[index] as BodyPart;
      part.before.from.copy(part.from);
      part.before.to.copy(part.to);
      part.from.fromArray(from.at).applyMatrix4(frameOf(from.bone).moved);
      part.to.fromArray(to.at).applyMatrix4(frameOf(to.bone).moved);
    }
  }

  /** Считает, что и в прошлом кадре тело было здесь же. */
  function forgetBefore() {
    for (const { from, to, before } of parts) {
      before.from.copy(from);
      before.to.copy(to);
    }
  }
  return { pose, headBone: headFrame.bone, read, forgetBefore };
}
export type BodyPose = ReturnType<typeof createBodyPose>["pose"];

/** Насколько рука сейчас лежит поперёк груди или поднята: тогда прядь ложится поверх неё. */
const acrossChest = { from: 0.25, to: 0.45 };

/** Доля, с которой прядь ложится поверх этой части руки, а не сбоку от неё. */
export function shareOverArm({ arm, from, to }: BodyPart, left: Vector3, along: Vector3) {
  along.copy(to).sub(from).normalize();
  if (arm?.segment === ArmSegment.upper) return Math.max(0, along.y);
  if (arm?.segment === ArmSegment.hand) return 0;
  return MathUtils.smoothstep(Math.abs(along.dot(left)), acrossChest.from, acrossChest.to);
}

const axis = new Vector3();
const nearest = new Vector3();
const away = new Vector3();
const straight = new Vector3();
/** Сдвиг почти вдоль поверхности был бы слишком длинным. Меньше этой доли он не считается. */
const leastShare = 0.35;

/** Как вывести точку из части тела. */
type Push = {
  /** Ближе этого к середине части точке быть нельзя. */
  reach: number;
  /** Подсказка, в какую сторону выходить, и насколько она важнее самого короткого пути. */
  way: Vector3;
  share: number;
  /** Выходить только вбок, не поднимаясь. */
  isLevel?: boolean;
};

/** Выводит точку из части тела. Отдаёт место касания от 0 до 1 или ничего, если точка снаружи. */
export function pushOut(
  point: Vector3,
  { from, to }: { from: Vector3; to: Vector3 },
  { reach, way, share, isLevel = false }: Push,
): number | undefined {
  axis.copy(to).sub(from);
  const along = away.copy(point).sub(from).dot(axis) / (axis.lengthSq() || 1);
  const place = MathUtils.clamp(along, 0, 1);
  nearest.copy(from).addScaledVector(axis, place);
  away.copy(point).sub(nearest);
  const distance = away.length();
  if (distance >= reach) return undefined;
  straight.copy(away.divideScalar(distance || 1));
  away.addScaledVector(way, share);
  if (isLevel) away.y = 0;
  away.normalize();
  const step = (reach - distance) / Math.max(leastShare, away.dot(straight));
  point.addScaledVector(away, Math.min(step, reach));
  return place;
}
