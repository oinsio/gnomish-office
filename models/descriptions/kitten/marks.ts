import { noise } from "../../build/geometry/noise.ts";
import { clamp, step } from "../../build/geometry/numbers.ts";
import type { Vector } from "../../build/model-description.ts";
import { bodyCurl } from "./curl-body.ts";
import { headCurl } from "./curl-head.ts";
import { headPiece } from "./fur-flow.ts";
import { bodyOwnMarks, headOwnMarks, type MarkSpot } from "./own-marks.ts";
import { bodyPortraits, headPortraits } from "./portraits.ts";
import { scatteredBlobs } from "./soft-spots.ts";

const { abs } = Math;

const spotAt = ([x, y, z]: Vector): MarkSpot => ({
  x,
  y,
  z,
  aside: abs(x),
  uneven: 0.055 * noise(x * 22, y * 22, z * 22),
});

/** Под подбородком и на грудке полосок и пятен нет: тёмное там похоже на грязь. */
const cleanAt = (piece: string, { y, z }: MarkSpot): number =>
  piece === headPiece
    ? step(0.52, 0.47, y) * step(-0.06, 0.04, z)
    : step(0.08, 0.16, z) * step(0.17, 0.24, y);

const ownMarksAt = (piece: string, spot: MarkSpot) =>
  piece === headPiece ? headOwnMarks(spot) : bodyOwnMarks(spot);

/** Насколько в этой точке видна голая кожа. */
export const skinAt = (piece: string, point: Vector): number =>
  clamp(ownMarksAt(piece, spotAt(point)).skin);

/**
 * Двенадцать примет окраса в точке, каждая от 0 до 1, а граница пятна проходит по 0.5. Цвет им даёт
 * сцена, поэтому новый окрас не требует новой лепки.
 *
 * Порядок: полоски, белое, тёмные кончики, первые пятна, вторые пятна, голая кожа, рисунок
 * чёрно-белой кошки, серое и рыжее в рисунке трёхцветной кошки, тёмное, светлое и тёплое в узоре
 * кёрла. Последняя примета на голой коже отмечает нос.
 */
export function marks(piece: string, point: Vector): number[] {
  const spot = spotAt(point);
  const { uneven } = spot;
  const clean = cleanAt(piece, spot);
  const { stripe, white, point: tip, skin } = ownMarksAt(piece, spot);
  const blobs = (seed: number, density: number, less: number) =>
    clamp(0.5 + (scatteredBlobs(point, seed, density) - less) * 2.2 + uneven - clean);
  return [
    stripe * (1 - clean),
    clamp(white + uneven * 0.6),
    tip,
    blobs(7.3, 3.6, 0.1),
    blobs(31.7, 3.9, 0.12),
    skin,
    ...(piece === headPiece ? headPortraits : bodyPortraits)(...point),
    ...(piece === headPiece ? headCurl : bodyCurl)(...point),
  ].map((mark) => clamp(mark));
}
