import { type AnimationAction, AnimationMixer, Mesh, type Object3D } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { Chance } from "../../shared/chance.ts";
import type { Acting, Motion } from "../catalog/model-passport.ts";
import { createMotionChoice } from "../catalog/motion-choice.ts";
import { hiddenParts } from "../catalog/part-switches.ts";
import type { ShownCharacter } from "../movement/crew.ts";
import type { ActorModel } from "./model-files.ts";
import { nameInFile } from "./part-names.ts";
import { listSkinnedParts } from "./skinned-parts.ts";

/** За столько секунд одно движение плавно сменяет другое. */
const blendSeconds = 0.2;

/** То, что есть на персонаже сверх его модели: одежда и волосы гнома, хвост кёрла. */
export type Trimming = {
  /** Одевает персонажа, если он выглядит не так, как сейчас. */
  dress: (character: ShownCharacter) => void;
  /** Показывает то, что зависит от движения. Персонаж к этому мигу уже принял позу. */
  follow: (motion: Motion | undefined, passed: number) => void;
  /** Говорит, что персонажа переставили, и раскачивать его волосы не нужно. */
  rest: () => void;
  remove: () => void;
};

/** Части модели, которые видны не всегда: инструменты и сменные части. */
function createPartSwitching(body: Object3D, { motions, switches = {} }: Acting) {
  const tools = Object.values(motions).flatMap((list) => list.flatMap(({ part }) => part ?? []));
  const named = new Set([...tools, ...Object.values(switches).flat()]);
  const parts: Object3D[] = [];
  body.traverse((part) => {
    if (named.has(nameInFile(part))) parts.push(part);
  });
  return (motion: Motion | undefined) => {
    const hidden = new Set([...tools, ...hiddenParts(switches, motion)]);
    if (motion?.part !== undefined) hidden.delete(motion.part);
    for (const part of parts) part.visible = !hidden.has(nameInFile(part));
  };
}

/** Играет движения модели и плавно сменяет одно другим. */
function createPlayer(body: Object3D, { animations }: ActorModel) {
  const mixer = new AnimationMixer(body);
  let played: { name: string; action: AnimationAction } | undefined;

  function play(motion: Motion | undefined) {
    if (!motion || motion.motion === played?.name) return;
    const clip = animations.find(({ name }) => name === motion.motion);
    if (!clip) return;
    const action = mixer.clipAction(clip).reset();
    action.setEffectiveTimeScale(motion.rate ?? 1).play();
    if (played) action.crossFadeFrom(played.action, blendSeconds, false);
    played = { name: motion.motion, action };
  }
  return {
    play,
    advance: (seconds: number) => mixer.update(seconds),
    stop: () => mixer.stopAllAction(),
  };
}

/** Персонаж в зале: своя копия модели со своим движением. */
export function createActor(
  model: ActorModel,
  passport: Acting,
  chance: Chance,
  trim: (body: Object3D) => Trimming | undefined = () => undefined,
) {
  const body = clone(model.scene);
  body.scale.setScalar(passport.scale);
  body.traverse((part) => {
    if (part instanceof Mesh) part.castShadow = true;
  });
  const player = createPlayer(body, model);
  const switchParts = createPartSwitching(body, passport);
  const choice = createMotionChoice(passport.motions, chance);
  const trimming = trim(body);

  /**
   * Ставит персонажа на место на этой высоте и показывает его действие в следующие секунды. Если на
   * самом деле прошло больше, об этом говорит `passed`.
   */
  function show(character: ShownCharacter, height: number, seconds: number, passed = seconds) {
    const { position, turn, action } = character;
    trimming?.dress(character);
    body.position.set(position.x, height, position.z);
    body.rotation.y = turn;
    const motion = choice.next(action, seconds);
    player.play(motion);
    switchParts(motion);
    player.advance(seconds);
    trimming?.follow(motion, passed);
  }

  function remove() {
    player.stop();
    trimming?.remove();
    for (const { skeleton } of listSkinnedParts(body)) skeleton.dispose();
    body.removeFromParent();
  }
  return { body, show, rest: () => trimming?.rest(), remove };
}
