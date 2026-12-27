import { type AnimationAction, AnimationMixer, Mesh, type Object3D, SkinnedMesh } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { Chance } from "../../shared/chance.ts";
import type { ActorPassport } from "../catalog/model-passport.ts";
import { createMotionChoice, type Motion } from "../catalog/motion-choice.ts";
import type { ShownCharacter } from "../movement/crew.ts";
import type { ActorModel } from "./model-files.ts";

/** За столько секунд одно движение плавно сменяет другое. */
const blendSeconds = 0.2;

/** Загрузчик убирает из имён частей пробелы и точки, а имя из файла хранит отдельно. */
const nameInFile = ({ name, userData }: Object3D): string => userData.name ?? name;

type ShownPassport = Pick<ActorPassport, "scale" | "motions">;

/** Персонаж в зале: своя копия модели со своим движением. */
export function createActor(model: ActorModel, passport: ShownPassport, chance: Chance) {
  const body = clone(model.scene);
  body.scale.setScalar(passport.scale);
  const tools = new Set(
    Object.values(passport.motions).flatMap((motions) => motions.flatMap(({ part }) => part ?? [])),
  );
  const toolParts: Object3D[] = [];
  body.traverse((part) => {
    if (part instanceof Mesh) part.castShadow = true;
    if (tools.has(nameInFile(part))) toolParts.push(part);
  });
  const mixer = new AnimationMixer(body);
  const choice = createMotionChoice(passport.motions, chance);
  let played: { motion: Motion; action: AnimationAction } | undefined;

  function play(motion: Motion | undefined) {
    if (!motion || motion.motion === played?.motion.motion) return;
    const clip = model.animations.find(({ name }) => name === motion.motion);
    if (!clip) return;
    const action = mixer.clipAction(clip).reset().play();
    if (played) action.crossFadeFrom(played.action, blendSeconds, false);
    played = { motion, action };
  }

  /** Ставит персонажа на место на этой высоте и показывает его действие в следующие секунды. */
  function show({ position, turn, action }: ShownCharacter, height: number, seconds: number) {
    body.position.set(position.x, height, position.z);
    body.rotation.y = turn;
    const motion = choice.next(action, seconds);
    play(motion);
    for (const part of toolParts) part.visible = nameInFile(part) === motion?.part;
    mixer.update(seconds);
  }

  function remove() {
    mixer.stopAllAction();
    body.traverse((part) => {
      if (part instanceof SkinnedMesh) part.skeleton.dispose();
    });
    body.removeFromParent();
  }
  return { body, show, remove };
}
