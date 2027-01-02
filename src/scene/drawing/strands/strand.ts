import { type Bone, MathUtils, type Matrix4, Quaternion, Vector3 } from "three";
import type { StrandManner } from "../../catalog/hair-strands.ts";

/** Сглаживает то, что видно на экране. */
const easing = 24;

const ahead = new Vector3();
const rest = new Vector3();

/** Какую долю пути к цели пройти за это время. Без времени путь проходится сразу. */
export const shareIn = (speed: number, seconds: number | undefined) =>
  seconds === undefined ? 1 : 1 - Math.exp(-speed * seconds);

/** Звено пряди. Положения записаны в мерках зала. */
export type Link = ReturnType<typeof createLink>;

function createLink(rest: Vector3, share: number, length: number, manner: StrandManner) {
  const firmness = MathUtils.lerp(...manner.hold, share);
  return {
    /** Место в файле причёсок и расстояние до звена выше. */
    rest,
    length,
    /** Насколько звено лежит на теле, а не идёт за головой. */
    lying: MathUtils.smoothstep(share, ...manner.lies),
    firmness,
    drag: 2 * manner.calm * Math.sqrt(firmness),
    at: new Vector3(),
    speed: new Vector3(),
    /** Где звено видно на экране. */
    shown: new Vector3(),
    /** Куда от звена выше оно смотрело в прошлом кадре, когда его вывели из тела. */
    hung: new Vector3(),
    /** Место, куда звено тянет, в прошлом кадре и сейчас, и скорость этого места. */
    from: new Vector3(),
    to: new Vector3(),
    pace: new Vector3(),
    load: new Vector3(),
    /** Насколько рука отодвинула звено. Записано в осях груди. */
    aside: new Vector3(),
  };
}

/** Цепочка костей от корня. Последняя ничего не ведёт, она только отмечает кончик. */
function listChain(root: Bone): Bone[] {
  const [next] = root.children as Bone[];
  return [root, ...(next ? listChain(next) : [])];
}

/** Прядь, которая висит на голове гнома. */
export type Strand = { manner: StrandManner; bones: Bone[]; links: Link[] };

export function createStrand(root: Bone, manner: StrandManner, headBind: Matrix4): Strand {
  const bones = listChain(root);
  const at = new Vector3().setFromMatrixPosition(headBind.clone().invert());
  const links = bones.map((bone, index) => {
    at.add(bone.position);
    const length = index === 0 ? 0 : bone.position.length();
    return createLink(at.clone(), index / (bones.length - 1), length, manner);
  });
  return { manner, bones, links };
}

/** Ставит прядь туда, куда её тянет, и останавливает. */
export function restStrand({ links }: Strand) {
  for (const link of links) {
    link.from.copy(link.to);
    link.at.copy(link.to);
    link.speed.set(0, 0, 0);
    link.pace.set(0, 0, 0);
  }
}

/** Запоминает, где прядь видна. Без времени она видна сразу там, где оказалась. */
export function showStrand({ links }: Strand, seconds: number | undefined) {
  for (const [index, link] of links.entries()) {
    link.from.copy(link.to);
    if (index === 0 || seconds === undefined) link.shown.copy(link.at);
    else link.shown.addScaledVector(link.pace, seconds).lerp(link.at, shareIn(easing, seconds));
  }
}

const parentTurn = new Quaternion();
const ownTurn = new Quaternion();

/** Поворачивает кости вдоль пряди. */
export function bendStrand({ bones, links }: Strand, head: Bone) {
  head.getWorldQuaternion(parentTurn);
  for (const [index, bone] of bones.slice(0, -1).entries()) {
    const from = links[index] as Link;
    const to = links[index + 1] as Link;
    const next = bones[index + 1] as Bone;
    ahead.copy(to.shown).sub(from.shown).normalize();
    rest.copy(next.position).normalize().applyQuaternion(parentTurn);
    ownTurn.setFromUnitVectors(rest, ahead).multiply(parentTurn);
    bone.quaternion.copy(parentTurn).invert().multiply(ownTurn);
    parentTurn.copy(ownTurn);
  }
}
