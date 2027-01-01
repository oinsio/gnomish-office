import { cross, subtract } from "../../build/geometry/vectors.ts";
import type { Bone, Vector } from "../../build/model-description.ts";
import { restMatrices } from "../../build/model-file/bone-matrices.ts";
import { boneNumber, type Place, pose } from "../../build/skeleton/pose.ts";
import { noRotation, rotationOfAxes } from "../../build/skeleton/rotations.ts";
import { HOLDS, type Hold, PALM } from "../gnomes/holds.ts";
import { type GnomeKind, KINDS } from "../gnomes/kinds.ts";
import { acts, LYING } from "./acts.ts";
import { moveApron } from "./apron-motion.ts";
import { moveBeard } from "./beard-motion.ts";
import { readKaykit } from "./kaykit-skeleton.ts";
import { keepLegsApart } from "./leg-room.ts";
import type { BeardedGnome, GnomeMotion, JointBone, Skeleton } from "./skeleton-parts.ts";
import { APRON_HINGES, BEARD_LOCKS } from "./soft-bones.ts";

/** Кости подола и, если у гнома длинная борода, кости её прядей. */
function softBones(bones: JointBone[], gnome?: BeardedGnome): JointBone[] {
  const hips = boneNumber(bones, "hips");
  const hipsPlace = pose(bones)[hips] as Place;
  const apron = APRON_HINGES.map(
    ([name, hinge]): JointBone => ({
      name,
      parent: hips,
      place: subtract(hinge, hipsPlace.place),
      rotation: noRotation,
    }),
  );
  if (!gnome?.beard) return apron;
  const chest = boneNumber(bones, "chest");
  const locks = BEARD_LOCKS.map(
    (name): JointBone => ({ name, parent: chest, place: [0, 0, 0], rotation: noRotation }),
  );
  return [...apron, ...locks];
}

/** Кость, на которой предмет лежит в правой ладони: ось Y смотрит на рабочий конец, ось X на большой палец. */
function seatBone(
  name: string,
  { at, along, side }: Hold,
  bones: JointBone[],
  { hand }: GnomeKind,
): JointBone {
  const parent = boneNumber(bones, "hand.r");
  const matrix = restMatrices(bones)[parent] as number[];
  const wrist = PALM[0] - Math.abs(matrix[12] as number);
  // Хват описан на левой ладони, а оси кости правой ладони идут в другом порядке.
  const inHand = ([x, y, z]: Vector): Vector => [-z, x, y];
  const thumbWay = inHand(side);
  const pointWay = inHand(along);
  return {
    name: `${name}.r`,
    parent,
    place: inHand([(at[0] - PALM[0]) * hand + wrist, at[1] * hand, at[2] * hand]),
    rotation: rotationOfAxes(thumbWay, pointWay, cross(thumbWay, pointWay)),
  };
}

/** Кости `pen.r` и `driver.r` ведут то, что гном держит не в кулаке. */
const seatBones = (bones: JointBone[], gnome: GnomeKind = KINDS.boy) => ({
  pen: seatBone("pen", HOLDS.pen, bones, gnome),
  driver: seatBone("driver", HOLDS.driver, bones, gnome),
});

/** Скелет по частям. Без гнома отдаёт кости, одинаковые для всех. */
function assemble(gnome?: BeardedGnome) {
  const { bones, clips } = readKaykit();
  // Кость hold ведёт то, что держат двумя руками: куб, чертёж, планшет.
  const body: JointBone[] = [
    ...bones,
    { name: "hold", parent: 0, place: [0, 1, 0.6], rotation: noRotation },
  ];
  const seats = seatBones(body, gnome);
  const dressed = [...body, ...softBones(body, gnome)];
  // Кости хвата стоят последними, потому что гардероб узнаёт остальные кости по номеру.
  const all: Bone[] = [...dressed, seats.pen, seats.driver];
  return { body, dressed, all, seats, clips };
}

/**
 * Кости гнома. Без гнома отдаёт кости, которые нужны гардеробу. Кости прядей есть только у гнома, у
 * которого известны точки бороды.
 */
export const skeletonBones = (gnome?: BeardedGnome): Bone[] => assemble(gnome).all;

/** Подгоняет движение под гнома: разводит ноги, кладёт подол на колени и отводит бороду от рук. */
function fitMotion(bones: JointBone[], motion: GnomeMotion, gnome: BeardedGnome): GnomeMotion {
  const rest = pose(bones);
  const apart = keepLegsApart(bones, motion, rest);
  const apron = moveApron(bones, apart, rest, gnome);
  const beard = gnome.beard ? moveBeard(bones, apart, rest, gnome) : [];
  return { ...apart, tracks: [...apart.tracks, ...apron, ...beard] };
}

/** Кости гнома и все его движения. */
export function gnomeSkeleton(gnome: BeardedGnome): Skeleton {
  const { body, dressed, all, seats, clips } = assemble(gnome);
  const motions = [
    ...clips.filter(({ name }) => name !== LYING),
    ...acts({ bones: body, clips, seats }, gnome),
  ];
  return {
    bones: all,
    clips: motions.map((motion) => {
      const { name, tracks } = fitMotion(dressed, motion, gnome);
      return { name, tracks };
    }),
  };
}
