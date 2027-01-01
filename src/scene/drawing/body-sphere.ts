import { Box3, type Object3D, Sphere } from "three";
import { listSkinnedParts } from "./skinned-parts.ts";

/** Насколько шар просторнее персонажа с раскинутыми руками, чтобы в нём поместилась любая поза. */
const spare = 1.5;

/**
 * Даёт всем частям персонажа один шар, в котором он помещается в любой позе. По нему видно, попала ли
 * часть на экран. Сама библиотека меряет каждую часть один раз, в первой позе, и потом часть может
 * пропасть. К тому же эта мерка долгая.
 */
export function enclose(body: Object3D) {
  const parts = listSkinnedParts(body);
  const box = new Box3();
  for (const { geometry } of parts) {
    geometry.boundingBox ?? geometry.computeBoundingBox();
    if (geometry.boundingBox) box.union(geometry.boundingBox);
  }
  const sphere = box.getBoundingSphere(new Sphere());
  sphere.radius *= spare;
  for (const part of parts) part.boundingSphere = sphere;
}
