import { smin } from "../../build/geometry/blend.ts";
import { clamp, step } from "../../build/geometry/numbers.ts";
import { box, capsule } from "../../build/geometry/solids.ts";
import type { Piece, Shape } from "../../build/model-description.ts";
import { GLOVE_LEATHER, leather, over, put, rgb } from "../paint.ts";
import { crease } from "./figure.ts";
import { HAND_POSES, type HandPose } from "./hand-poses.ts";
import { PALM } from "./holds.ts";
import type { Figure } from "./kinds.ts";
import { blush, litSkin } from "./skin-tones.ts";

const { max, min, sqrt } = Math;

const armHeight = 1.286;

/** Толщина голой руки у локтя и у запястья. */
export type Forearm = [elbow: number, wrist: number];

/**
 * Предплечье. Рукав закрывает локоть, поэтому голое только запястье между рукавом и крагой. Сама крага
 * лежит среди перчаток.
 */
export function forearm([elbow, wrist]: Forearm, skin: string): Piece {
  const skinColor = rgb(skin);
  return {
    name: "предплечье",
    node: "Body",
    mirror: true,
    keep: true,
    shape: capsule([0.5, armHeight, -0.01], [0.68, armHeight, 0], elbow, wrist),
    min: [0.4, 1.18, -0.11],
    max: [0.77, 1.4, 0.11],
    step: 0.01,
    triangleCount: 260,
    detail: 0.8,
    soft: true,
    paintSpot: ({ normal }, paint) => {
      put(paint, skinColor);
      over(paint, blush, 0.14);
      over(paint, litSkin, clamp(normal[1]) * 0.25);
      paint.rough = 0.58;
    },
  };
}

/** Ладонь с пальцами в перчатке. Мерки пальцев даны для ладони размером 1. */
function handShape({ fingers, thumb }: HandPose, size: number): Shape {
  const palm = box([0.848, 0.002, 0], [0.056, 0.04, 0.074], 0.034);
  const wrist = capsule([0.74, 0, 0], [0.8, 0, 0], 0.05);
  return (px, py, pz) => {
    const x = (px - PALM[0]) / size + PALM[0];
    const y = (py - armHeight) / size;
    const z = pz / size;
    let distance = smin(palm(x, y, z), wrist(x, y, z), 0.05);
    for (const finger of fingers) distance = smin(distance, finger(x, y, z), 0.009);
    return smin(distance, thumb(x, y, z), 0.022) * size;
  };
}

/** Складки перчатки у запястья. */
const gloveFolds: Shape = (x, y, z) =>
  0.0035 * crease(x, y, z, 13) * step(0.74, 0.79, x) * step(0.88, 0.82, x);

/**
 * Перчатки. Ладонь бывает пяти видов: кулак держит рукоять, раскрытая машет и носит куб, у третьей
 * большой палец смотрит вверх, четвёртая держит карандаш, а пятая отвёртку. Движение включает нужную.
 */
export const gloves = ({ hand, wrist }: Figure): Piece[] =>
  Object.entries(HAND_POSES).map(([pose, shape]) => {
    const palm = handShape(shape, hand);
    const cuff: Shape = (x, y, z) =>
      max(sqrt((y - armHeight) ** 2 + z * z) - wrist + 0.004, 0.63 - x, x - 0.8);
    return {
      name: "перчатка",
      node: `Hand-${pose}`,
      mirror: true,
      sided: true,
      set: `hand ${pose}`,
      keep: true,
      shape: (x, y, z) => min(palm(x, y, z), cuff(x, y, z)) - gloveFolds(x, y, z),
      min: [0.58, 1.08, -0.19],
      max: [shape.reach, 1.42, 0.28],
      step: 0.0072,
      triangleCount: pose === "open" ? 2500 : 2100,
      detail: 1,
      paintSpot: (spot, paint) => {
        leather(paint, spot, GLOVE_LEATHER);
        over(paint, GLOVE_LEATHER[2], step(0.008, -0.01, spot.ridge) * 0.1);
      },
    };
  });
