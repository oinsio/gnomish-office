import { Frame } from "../../build/geometry/frame.ts";
import { subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import type { SourceFile } from "../../build/model-file/source-file.ts";
import {
  combine,
  noRotation,
  type Rotation,
  reverse,
  turn,
} from "../../build/skeleton/rotations.ts";
import type { JointBone } from "../motions/skeleton-parts.ts";
import { eye } from "./eye.ts";
import { JOINTS } from "./joints.ts";
import { BENDS, tailBone } from "./tail.ts";

/** Кость котёнка и то, что о ней нужно знать, чтобы переделать движения кота Vuena. */
export type Joint = JointBone & {
  /** Как кость повёрнута в мире. */
  turned: Rotation;
  /** Сдвиг от опоры у кота Vuena. */
  was: Vector;
};

/** Веко и ось, вокруг которой оно крутится. */
export type Lid = { name: string; axis: Vector };

/** Первая кость хвоста, которой у кота Vuena нет. Изгиб предыдущей делится на неё и остальные. */
const firstAddedTail = 2;
export const splitTailBone = tailBone(firstAddedTail - 1);
export const addedTailBones = BENDS.map((_, index) => tailBone(index)).slice(firstAddedTail);

const nowhere: Vector = [0, 0, 0];

/** Место сустава относительно опоры. */
const placeOnSupport = (support: Joint, place: Vector): Vector =>
  turn(reverse(support.turned), subtract(place, JOINTS[support.name] as Vector));

/**
 * Переставляет суставы под новую лепку. Повороты в покое остаются прежними, поэтому старые движения
 * подходят без пересчёта.
 */
function readJoints({ json: { nodes } }: SourceFile): Joint[] {
  const joints: Joint[] = [];
  function walk(index: number, parent: number) {
    const node = nodes[index] as SourceFile["json"]["nodes"][number];
    const { name, translation = nowhere, rotation = noRotation, children = [] } = node;
    const place = JOINTS[name];
    if (!place) return;
    const support = joints[parent];
    const r = rotation as Rotation;
    const own = joints.push({
      name,
      parent,
      place: support ? placeOnSupport(support, place) : place,
      rotation: r,
      turned: support ? combine(support.turned, r) : r,
      was: translation as Vector,
    });
    for (const child of children) walk(child, own - 1);
  }
  walk(
    nodes.findIndex(({ name }) => name === "Root"),
    -1,
  );
  return joints;
}

/** Добавляет кость, которой у кота Vuena нет. В покое она повёрнута так же, как опора. */
function addJoint(joints: Joint[], name: string, supportName: string, place: Vector) {
  const parent = joints.findIndex((joint) => joint.name === supportName);
  const support = joints[parent] as Joint;
  joints.push({
    name,
    parent,
    place: placeOnSupport(support, place),
    rotation: noRotation,
    turned: support.turned,
    was: nowhere,
  });
}

/** Ставит в глаза кости век. Веко крутится вокруг оси глаза, которая идёт поперёк взгляда. */
function addLids(joints: Joint[]): Lid[] {
  const { turned } = joints.find(({ name }) => name === "Head") as Joint;
  const middle = eye.E.out(0, 0, 0) as Vector;
  const { right } = new Frame(middle, [Math.sin(eye.yaw), 0, Math.cos(eye.yaw)]);
  return [
    { name: "Lid_L", sign: 1 },
    { name: "Lid_R", sign: -1 },
  ].map(({ name, sign }) => {
    addJoint(joints, name, "Head", [sign * middle[0], middle[1], middle[2]]);
    return {
      name,
      axis: turn(reverse(turned), [right[0], sign * right[1], sign * right[2]]),
    };
  });
}

/** Все кости котёнка и его веки. */
export function kittenJoints(source: SourceFile): { joints: Joint[]; lids: Lid[] } {
  const joints = readJoints(source);
  const place = (name: string) => JOINTS[name] as Vector;
  // У кота Vuena в хвосте две кости, а здесь пять.
  addedTailBones.forEach((name, index) => {
    addJoint(joints, name, tailBone(firstAddedTail + index - 1), place(name));
  });
  // Спина спящего котёнка гнётся дугой, поэтому костей в ней четыре. В остальных движениях новые кости
  // просто повторяют за тазом и грудью.
  addJoint(joints, "Waist", "Hips", place("Waist"));
  addJoint(joints, "Chest", "Spine", place("Chest"));
  return { joints, lids: addLids(joints) };
}
