import { step } from "../../build/geometry/numbers.ts";
import type { BoneShare, Vector } from "../../build/model-description.ts";
import type { BeardShape } from "../gnomes/kinds.ts";

// Кости подола и бороды. У человечков KayKit их нет, поэтому движение им считаем сами.

/** Половины подола: имя кости и место, где половина крепится к ремню. */
export const APRON_HINGES: [bone: string, hinge: Vector][] = [
  ["apron.l", [0.12, 0.88, 0.115]],
  ["apron.r", [-0.12, 0.88, 0.115]],
];

/** Кости левой, средней и правой прядей бороды. */
export const BEARD_LOCKS = ["beard.l", "beard.m", "beard.r"];

/** Высота ремешка на подоле, в петлях которого висят мерные инструменты. */
export const TOOL_LOOPS_HEIGHT = 0.858;

/** Доли костей в точке подола: левая половина, правая половина и таз. */
export function hemShares(x: number, y: number): Vector {
  const free = step(0.935, 0.83, y);
  const left = step(-0.2, 0.2, x);
  return [free * left, free * (1 - left), 1 - free];
}

/**
 * Какие кости ведут точку бороды. Она растёт из подбородка, а кончиками лежит на груди, поэтому не
 * крутится вместе с головой. Низ поделён на левую, среднюю и правую пряди.
 *
 * Бороду, собранную в кольцо, у кольца и ниже ведёт одна средняя кость, иначе пряди из кольца вылезут.
 * Короткая сверху держится за голову, а кончик лежит на груди, поэтому пряжки лямок сквозь неё не
 * проходят.
 */
export function beardBones(
  x: number,
  y: number,
  z: number,
  chin: BeardShape = "wide",
): BoneShare[] {
  const onChest = step(1.46, 1.24, y) * step(-0.04, 0.08, z);
  if (chin === "short") {
    return [
      ["head", 1 - onChest * 0.85],
      ["chest", onChest * 0.85],
    ];
  }
  const aboveRing = chin === "tied" ? step(1.21, 1.34, y) : 1;
  const left = step(0, 0.14, x) * aboveRing;
  const right = step(0, 0.14, -x) * aboveRing;
  return [
    ["head", 1 - onChest],
    ["beard.l", onChest * left],
    ["beard.m", onChest * (1 - left - right)],
    ["beard.r", onChest * right],
  ];
}
