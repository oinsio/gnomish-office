import { sphere } from "../../build/geometry/solids.ts";
import type { Piece, Shape, Vector } from "../../build/model-description.ts";
import { bodyShape } from "./body-shape.ts";
import { ear } from "./ear.ts";
import { eye, lidHeight, lidSurface } from "./eye.ts";
import { bodyPiece, hairsOf, headPiece } from "./fur-flow.ts";
import { furPaint, lidPaint } from "./fur-paint.ts";
import { headShape, headWithMouth } from "./head-shape.ts";
import { marks } from "./marks.ts";

export const lidPiece = "веко";

/** Форма головы вместе с ушами и форма одних ушей. */
export type KittenHead = { shape: Shape; ear: Shape };

/** Общее у всех кусков котёнка. */
const common = { step: 0.008, bendLimit: 0.6, dim: 0.66, keep: true };

const marksOf = (piece: string) => (x: number, y: number, z: number) => marks(piece, [x, y, z]);

/** Рельеф шерсти: виден только вблизи и в бликах. */
function withHairs(piece: string, shape: Shape, depth: number): Shape {
  const hairs = hairsOf(piece);
  return (x, y, z) => {
    const distance = shape(x, y, z);
    return distance > 0.03 || distance < -0.03 ? distance : distance - depth * hairs(x, y, z);
  };
}

const headOfKitten = (): Piece => ({
  ...common,
  name: headPiece,
  node: "Head",
  shape: headShape,
  relief: withHairs(headPiece, headWithMouth, 0.0016),
  min: [-0.42, 0.38, -0.12],
  max: [0.42, 1.1, 0.5],
  step: 0.0052,
  triangleCount: 7600,
  detail: (_x, y, z) => (y > 0.8 ? 1.5 : z > 0.17 ? 3 : 0.6),
  probe: 0.0016,
  apart: [lidPiece],
  paintSpot: furPaint(headPiece, 0.21),
  marks: marksOf(headPiece),
});

const bodyOfKitten = (): Piece => ({
  ...common,
  name: bodyPiece,
  node: "Body",
  shape: bodyShape,
  relief: withHairs(bodyPiece, bodyShape, 0.0018),
  min: [-0.24, -0.02, -0.62],
  max: [0.24, 0.92, 0.29],
  step: 0.0072,
  triangleCount: 5200,
  detail: (_x, y) => (y < 0.2 ? 1.7 : 0.55),
  paintSpot: furPaint(bodyPiece, 0.28),
  marks: marksOf(bodyPiece),
});

/** Краска у каждого века своя, потому что пятно может лежать только на одной стороне мордочки. */
function lidOfKitten(side: 1 | -1): Piece {
  const ball = sphere(eye.E.out(0, 0, 0) as Vector, eye.r + lidHeight);
  const isLeft = side > 0;
  return {
    ...common,
    name: lidPiece,
    node: "Lids",
    mesh: lidSurface(side),
    shape: (x, y, z) => ball(x * side, y, z),
    min: isLeft ? [0.02, 0.5, 0.2] : [-0.26, 0.5, 0.2],
    max: isLeft ? [0.26, 0.76, 0.47] : [-0.02, 0.76, 0.47],
    detail: 1.6,
    apart: [headPiece],
    paintSpot: lidPaint(side),
    marks: marksOf(headPiece),
  };
}

/**
 * Куски котёнка: голова, туловище с лапами и хвостом и два века. Вместе с ними отдаёт формы головы и
 * туловища, по которым растёт шерсть.
 *
 * Поле `k` говорит, насколько подробна картинка в этом месте. Под прядями краску не видно, поэтому
 * место на картинке отдано мордочке, ушам и лапам.
 */
export function kitten(): Piece[] & { head: KittenHead; body: Shape } {
  const pieces = [headOfKitten(), bodyOfKitten(), lidOfKitten(1), lidOfKitten(-1)];
  return Object.assign(pieces, { head: { shape: headShape, ear }, body: bodyShape });
}
