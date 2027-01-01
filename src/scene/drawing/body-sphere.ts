import { Box3, type Object3D, SkinnedMesh, Sphere } from "three";

/** Насколько шар просторнее персонажа с раскинутыми руками, чтобы в нём поместилась любая поза. */
const spare = 1.5;

/**
 * Даёт всем частям персонажа один шар, в котором он помещается в любой позе. По нему видно, попала ли
 * часть на экран. Сама библиотека меряет каждую часть один раз, в первой позе, и потом часть может
 * пропасть. К тому же эта мерка долгая.
 */
export function enclose(body: Object3D) {
  const parts: SkinnedMesh[] = [];
  const box = new Box3();
  body.traverse((part) => {
    if (!(part instanceof SkinnedMesh)) return;
    parts.push(part);
    part.geometry.boundingBox ?? part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox) box.union(part.geometry.boundingBox);
  });
  const sphere = box.getBoundingSphere(new Sphere());
  sphere.radius *= spare;
  for (const part of parts) part.boundingSphere = sphere;
}
