import type { Bone, BoneShare, Part } from "../model-description.ts";

/** Вершину ведут не больше четырёх костей. Так читают файл модели все программы. */
const bonesPerVertex = 4;
/** Меньшую долю на глаз не заметить. */
const smallestShare = 0.002;
/** Доли записаны целыми числами, и вместе они дают ровно столько. */
const wholeShare = 255;

/** Часть, у которой для каждой вершины записаны номера костей и их доли, по четыре числа. */
export type BoundPart = Part & { boneNumbers: Uint8Array; boneShares: Uint8Array };

/** Складывает доли одной кости и оставляет самые заметные. */
function strongest(shares: BoneShare[]): BoneShare[] {
  const sums: Record<string, number> = {};
  for (const [bone, share] of shares) {
    if (share > smallestShare) sums[bone] = (sums[bone] || 0) + share;
  }
  return Object.entries(sums)
    .sort((a, b) => b[1] - a[1])
    .slice(0, bonesPerVertex);
}

/** Переводит доли в целые числа. Остаток от округления достаётся главной кости. */
function toWholeShares(shares: BoneShare[]): number[] {
  const sum = shares.reduce((total, [, share]) => total + share, 0);
  const whole = shares.map(([, share]) => Math.round((share / sum) * wholeShare));
  whole[0] = (whole[0] as number) + wholeShare - whole.reduce((a, b) => a + b, 0);
  return whole;
}

/** Заменяет имена костей номерами. */
export function bindBones(part: Part, bones: Bone[]): BoundPart {
  const numbers = new Map(bones.map(({ name }, index) => [name, index]));
  const boneNumbers = new Uint8Array(part.bones.length * bonesPerVertex);
  const boneShares = new Uint8Array(part.bones.length * bonesPerVertex);
  part.bones.forEach((shares, vertex) => {
    const kept = strongest(shares);
    if (kept.length === 0) throw new Error(`вершину части ${part.name} не ведёт ни одна кость`);
    const whole = toWholeShares(kept);
    kept.forEach(([bone], index) => {
      const number = numbers.get(bone);
      if (number === undefined) throw new Error(`нет кости ${bone}`);
      boneNumbers[vertex * bonesPerVertex + index] = number;
      boneShares[vertex * bonesPerVertex + index] = whole[index] as number;
    });
  });
  return { ...part, boneNumbers, boneShares };
}
