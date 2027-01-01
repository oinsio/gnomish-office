import type { Bone, Object3D, Skeleton } from "three";

/** Загрузчик убирает из имён частей пробелы и точки, а имя из файла хранит отдельно. */
export const nameInFile = ({ name, userData }: Object3D): string => userData.name ?? name;

/** Кость скелета по имени из файла модели. */
export function findBone({ bones }: Skeleton, name: string): Bone {
  const bone = bones.find((known) => nameInFile(known) === name);
  if (!bone) throw new Error(`В модели гнома нет кости ${name}`);
  return bone;
}
