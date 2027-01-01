import { type Object3D, Skeleton, Vector3 } from "three";
import type { HairStrands } from "../catalog/hair-strands.ts";
import { findBone, nameInFile } from "./part-names.ts";
import { createBodyPose } from "./strands/body-parts.ts";
import { bendStrand, createStrand, restStrand, type Strand, showStrand } from "./strands/strand.ts";
import { aimStrand } from "./strands/strand-aim.ts";
import { clearStrand } from "./strands/strand-clearing.ts";
import { type Body, jerkStrand, moveStrand } from "./strands/strand-motion.ts";

const stepsInSecond = 120;
/** Самый длинный шаг расчёта. */
const longestStepSeconds = 1 / stepsInSecond;
/** Столько шагов хватает, чтобы прядь успокоилась. */
const stepsToRest = 150;
/** Гномы так быстро не ходят. Значит, гнома просто переставили. */
const fastestGnome = 8;
/** После такого долгого кадра прядь сразу показывают в покое. */
const longestFrameSeconds = 1;
/** Если за кадр гном повернулся сильнее, его тоже переставили. Это косинус угла. */
const strongestTurn = 0.8;

/** Гном, на голове которого висят пряди. */
type Wearer = { body: Object3D; skeleton: Skeleton; strands: HairStrands };

/** Двигает пряди одной причёски вслед за гномом. */
function createMovement({ body, skeleton, strands }: Wearer, hung: readonly Strand[]) {
  const { pose, headBone, read, forgetBefore } = createBodyPose(skeleton, strands);
  const standsAt = new Vector3();
  const stoodAt = new Vector3();
  const facedTo = new Vector3();
  let isShown = false;

  function wasMovedByHand(seconds: number) {
    if (!isShown || seconds > longestFrameSeconds) return true;
    if (pose.ahead.dot(facedTo) < strongestTurn) return true;
    return standsAt.distanceTo(stoodAt) > fastestGnome * seconds;
  }

  function runSteps(count: number, seconds: number, frameSeconds: number) {
    const between = pose.parts
      .filter(({ arm }) => !arm)
      .map((part) => ({ part, from: new Vector3(), to: new Vector3() }));
    const scene: Body = { between, size: pose.size, floor: standsAt.y };
    for (let step = 1; step <= count; step += 1) {
      const share = step / count;
      for (const { part, from, to } of between) {
        from.copy(part.before.from).lerp(part.from, share);
        to.copy(part.before.to).lerp(part.to, share);
      }
      for (const strand of hung) moveStrand(strand, scene, { share, seconds, frameSeconds });
    }
  }

  // Requirement: scene/living-hair / Гнома переставили
  function settle() {
    for (const strand of hung) {
      aimStrand(strand, pose, undefined);
      restStrand(strand);
    }
    forgetBefore();
    runSteps(stepsToRest, longestStepSeconds, longestStepSeconds);
    for (const strand of hung) showStrand(strand, undefined);
  }

  function sway(seconds: number) {
    for (const strand of hung) {
      aimStrand(strand, pose, seconds);
      jerkStrand(strand, pose.size, seconds);
    }
    const count = Math.ceil(seconds / longestStepSeconds);
    runSteps(count, seconds / count, seconds);
    for (const strand of hung) showStrand(strand, seconds);
  }

  // Requirement: scene/living-hair / Пряди висят и идут за головой
  // Requirement: scene/living-hair / Пряди не проходят сквозь тело
  /** Показывает пряди через это время. Гном к этому мигу уже принял свою позу. */
  function move(seconds: number) {
    if (seconds <= 0) return;
    read();
    body.getWorldPosition(standsAt);
    const wasMoved = wasMovedByHand(seconds);
    if (wasMoved) settle();
    else sway(seconds);
    isShown = true;
    stoodAt.copy(standsAt);
    facedTo.copy(pose.ahead);
    for (const strand of hung) {
      clearStrand(strand, pose, wasMoved ? undefined : seconds);
      bendStrand(strand, headBone);
    }
  }

  /** Просит показать пряди в покое, когда придёт следующий кадр. */
  function rest() {
    isShown = false;
  }
  return { move, rest };
}

/** Вешает на голову гнома пряди причёски. У коротких причёсок их нет. */
export function hangHair(wearer: Wearer, shelf: Skeleton, hairdo: string) {
  const { skeleton, strands } = wearer;
  const head = findBone(skeleton, strands.head);
  const headBind = skeleton.boneInverses[skeleton.bones.indexOf(head)];
  const manners = strands.hairdos[hairdo] ?? [];
  const hung = manners.flatMap((manner) => {
    const root = findBone(shelf, manner.root).clone();
    head.add(root);
    return headBind ? [createStrand(root, manner, headBind)] : [];
  });
  const own = new Map(
    hung.flatMap(({ bones }) => bones).map((bone) => [nameInFile(bone), bone] as const),
  );
  const bones = shelf.bones.map((bone) => own.get(nameInFile(bone)) ?? head);
  const hairSkeleton = new Skeleton(bones, shelf.boneInverses);
  const movement = hung.length > 0 ? createMovement(wearer, hung) : undefined;

  function remove() {
    for (const { bones: chain } of hung) chain[0]?.removeFromParent();
    hairSkeleton.dispose();
  }
  return {
    skeleton: hairSkeleton,
    /** Сколько прядей висит на голове. */
    strandCount: hung.length,
    move: (seconds: number) => movement?.move(seconds),
    rest: () => movement?.rest(),
    remove,
  };
}
export type HungHair = ReturnType<typeof hangHair>;
