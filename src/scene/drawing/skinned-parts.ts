import { type BufferGeometry, type MeshStandardMaterial, type Object3D, SkinnedMesh } from "three";

/** Часть персонажа, которую двигают его кости. */
export type SkinnedPart = SkinnedMesh<BufferGeometry, MeshStandardMaterial>;

export const isSkinnedPart = (part: Object3D): part is SkinnedPart => part instanceof SkinnedMesh;

/** Все части персонажа, которые двигают кости. */
export function listSkinnedParts(body: Object3D): SkinnedPart[] {
  const parts: SkinnedPart[] = [];
  body.traverse((part) => {
    if (isSkinnedPart(part)) parts.push(part);
  });
  return parts;
}
