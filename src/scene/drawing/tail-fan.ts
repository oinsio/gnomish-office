import { MathUtils, type Object3D, Vector3 } from "three";
import type { CoatPainting } from "../catalog/coat-paint.ts";
import { findBone } from "./part-names.ts";
import { isSkinnedPart } from "./skinned-parts.ts";

/** С какого подъёма хвоста пряди начинают раскрываться и на каком раскрыты совсем. */
const fan = { from: 0.1, whole: 0.7 };

/** Раскрывает пушистый хвост, когда он поднят: пряди отгибаются в стороны, как листья пальмы. */
export function createTailFan(body: Object3D, { curlTail, tailBones }: CoatPainting) {
  const tail = body.getObjectByName(curlTail);
  if (!tail || !isSkinnedPart(tail) || !tail.visible) return undefined;
  const [low, high] = tailBones.map((name) => findBone(tail.skeleton, name));
  const start = new Vector3();
  const end = new Vector3();
  return () => {
    low?.getWorldPosition(start);
    high?.getWorldPosition(end);
    const raised = end.sub(start).normalize().y;
    if (tail.morphTargetInfluences) {
      tail.morphTargetInfluences[0] = MathUtils.smoothstep(raised, fan.from, fan.whole);
    }
  };
}
