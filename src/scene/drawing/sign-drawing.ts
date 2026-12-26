import { type Camera, Group, Vector3 } from "three";
import type { Passports } from "../catalog/model-set.ts";
import type { SignRole } from "../roles.ts";
import type { PropModels } from "./model-files.ts";

/** Знак висит на столько метров выше верха куба. */
const signAbove = 0.6;
/** Столько метров на экране между серединой верха куба и серединой знака. Меньше знак закрыл бы номер. */
const signClear = 0.72;
/** Знаки кубов одной стопки висят друг над другом в том же порядке, что и кубы. */
const signStep = 0.7;

/** Над чем висит знак. */
export type SignPlace = {
  /** Середина верхней грани куба или стопки. */
  top: Vector3;
  /** Каким по счёту снизу знак висит над стопкой. */
  level: number;
};
type DrawnSign = SignPlace & { role: SignRole; group: Group };

const upward = new Vector3(0, 1, 0);

/**
 * Место знака над кубом. Если смотреть сверху, знак над кубом закрыл бы номер, поэтому он отодвинут
 * по полу от человека.
 */
function placeSign({ top, level }: SignPlace, camera: Camera): Vector3 {
  const toCube = top.clone().sub(camera.position).normalize();
  const away = toCube.clone().setY(0).normalize();
  const steepness = Math.max(-toCube.y, 0);
  const above = signAbove + level * signStep;
  const seenAbove = above * Math.sqrt(1 - steepness * steepness);
  const missing = signClear + level * signStep - seenAbove;
  const aside = steepness > 0 ? Math.max(missing / steepness, 0) : 0;
  return top
    .clone()
    .addScaledVector(upward, above)
    .addScaledVector(away, Math.min(aside, above + signClear));
}

// Requirement: scene/task-cubes / Знак причины
/** Рисует знаки причин над кубами. */
export function createSignDrawing(models: PropModels, passports: Passports) {
  const group = new Group();
  const signs = new Map<string, DrawnSign>();

  function remove(taskNumber: string) {
    signs.get(taskNumber)?.group.removeFromParent();
    signs.delete(taskNumber);
  }

  function build(taskNumber: string, role: SignRole): Group {
    const sign = new Group();
    const model = models[role].clone();
    model.scale.setScalar(passports[role].scale);
    sign.name = `sign ${taskNumber}`;
    sign.add(model);
    group.add(sign);
    return sign;
  }

  function hang(taskNumber: string, role: SignRole, place: SignPlace) {
    const known = signs.get(taskNumber);
    if (known?.role !== role) remove(taskNumber);
    const sign = signs.get(taskNumber)?.group ?? build(taskNumber, role);
    signs.set(taskNumber, { ...place, role, group: sign });
  }

  /** Поворачивает знаки к камере. */
  function faceCamera(camera: Camera) {
    // Верх знака направлен к верху экрана, иначе сбоку от середины экрана знак завалится набок.
    const screenUp = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const sign of signs.values()) {
      sign.group.position.copy(placeSign(sign, camera));
      sign.group.up.copy(screenUp);
      sign.group.lookAt(camera.position);
    }
  }
  return { group, hang, remove, faceCamera };
}
