import { curve } from "../../build/geometry/curve.ts";
import { step } from "../../build/geometry/numbers.ts";
import { subtract } from "../../build/geometry/vectors.ts";
import type { Bone, BoneShare, Vector } from "../../build/model-description.ts";
import type { Place } from "../../build/skeleton/pose.ts";
import { noRotation } from "../../build/skeleton/rotations.ts";
import { KNOTS, MANE, NECK } from "../gnomes/knots.ts";

// Живые пряди: косы, хвосты и распущенные волосы. Здесь сказано, где стоят их кости и какие точки
// причёски они ведут, а движение им считает страница, пока цех открыт.

const { floor, min } = Math;

const tailLinks = 8;
const maneLinks = 6;

/** Путь пряди, разрезанный на звенья. `side` равный -1 отражает его на правую сторону. */
const cutIntoLinks = (line: (share: number) => Vector, links: number, side = 1): Vector[] =>
  Array.from({ length: links + 1 }, (_, index) => {
    const [x, y, z] = line(index / links);
    return [side * x, y, z];
  });

const maneChain = (place: keyof typeof MANE, side: number) =>
  cutIntoLinks(curve(MANE[place].map(([x, y, z]) => [x, NECK + y, z])), maneLinks, side);

/**
 * Цепочки костей: где лежат их звенья, когда гномка стоит. Последняя точка отмечает кончик. У
 * распущенных волос четыре цепочки: спереди и сзади, слева и справа.
 */
const CHAINS = {
  tail: cutIntoLinks(KNOTS.high.line, tailLinks),
  low: cutIntoLinks(KNOTS.low.line, tailLinks),
  "plait.l": cutIntoLinks(KNOTS.braids.line, tailLinks),
  "plait.r": cutIntoLinks(KNOTS.braids.line, tailLinks, -1),
  "lock.fl": maneChain("front", 1),
  "lock.fr": maneChain("front", -1),
  "lock.bl": maneChain("back", 1),
  "lock.br": maneChain("back", -1),
};
type ChainName = keyof typeof CHAINS;

/** Добавляет цепочки к костям скелета. Все они растут из головы. `bind` это места костей. */
export function strung<Skeleton extends { bones: Bone[] }>(
  skeleton: Skeleton,
  bind: Place[],
): Skeleton {
  const { bones } = skeleton;
  const head = bones.findIndex(({ name }) => name === "head");
  for (const [chain, joints] of Object.entries(CHAINS)) {
    let parent = head;
    let from = (bind[head] as Place).place;
    for (const [index, joint] of joints.entries()) {
      bones.push({
        name: `${chain}.${index}`,
        parent,
        place: subtract(joint, from),
        rotation: [...noRotation],
      });
      parent = bones.length - 1;
      from = joint;
    }
  }
  return skeleton;
}

const onHead = (): BoneShare[] => [["head", 1]];

/** Меньшую долю цепочки не учитываем. */
const smallestShare = 0.002;

/**
 * Кости, которые ведут точку цепочки на расстоянии `links` звеньев от корня. Соседние звенья сменяют
 * друг друга плавно, поэтому прядь гнётся дугой, а не ломается. `share` это доля этой цепочки.
 */
function bonesAlong(chain: ChainName, links: number, share = 1): BoneShare[] {
  if (share < smallestShare) return [];
  const position = links - 0.5;
  const index = floor(position);
  const last = CHAINS[chain].length - 2;
  const bone = (number: number) => (number < 0 ? "head" : `${chain}.${min(number, last)}`);
  return [
    [bone(index), share * (1 - position + index)],
    [bone(index + 1), share * (position - index)],
  ];
}

/** Точка хвоста или косы на доле длины `tail`. Всё, что выше, держится за голову. */
const bonesOfTail = (chain: ChainName, tail: number): BoneShare[] =>
  tail < 0 ? onHead() : bonesAlong(chain, tail * (CHAINS[chain].length - 1));

/**
 * Точка распущенных волос. Спереди и сзади они разделены ухом, а сзади левая половина плавно переходит
 * в правую.
 */
function bonesOfMane([x, y, z]: Vector): BoneShare[] {
  const [top, next] = CHAINS["lock.fl"] as [Vector, Vector];
  const links = (top[1] - y) / (top[1] - next[1]);
  const front = step(-0.16, -0.04, z);
  const left = step(-0.13, 0.13, x);
  return [
    ...bonesAlong("lock.fl", links, front * left),
    ...bonesAlong("lock.fr", links, front * (1 - left)),
    ...bonesAlong("lock.bl", links, (1 - front) * left),
    ...bonesAlong("lock.br", links, (1 - front) * (1 - left)),
  ];
}

/** Такая доля длины у волос, которые лежат прямо на голове и никогда от неё не отходят. */
export const STILL = -2;

/**
 * Какие кости ведут точку причёски. `tail` это доля длины хвоста или косы, а у остальных волос она
 * меньше нуля.
 */
export type LeadPoint = (point: Vector, tail: number) => BoneShare[];

const leadMane: LeadPoint = (point, tail) => (tail === STILL ? onHead() : bonesOfMane(point));

/** Причёски с живыми прядями. У тех, которых здесь нет, волосы держатся за голову. */
export const LED: Partial<Record<string, LeadPoint>> = {
  high: (_, tail) => bonesOfTail("tail", tail),
  low: (_, tail) => bonesOfTail("low", tail),
  braids: ([x], tail) => bonesOfTail(x < 0 ? "plait.r" : "plait.l", tail),
  loose: leadMane,
  bob: leadMane,
};
