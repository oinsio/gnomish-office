import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import type { Paint, Spot } from "../../build/model-description.ts";
import { type Color, over, put, rgb } from "../paint.ts";
import { backPaw, frontPaw } from "./body-shape.ts";
import { earAt } from "./ear.ts";
import { eye, fromEdge, lidSeam } from "./eye.ts";
import { toMouth } from "./face-shape.ts";
import { hairsOf, headPiece } from "./fur-flow.ts";
import { skinAt } from "./marks.ts";

// Шерсть красим серым: окрас ляжет поверх. Своего цвета здесь только нос, уши, подушечки, губы и
// тёмный ободок глаз.

const { abs, exp, sqrt } = Math;

const SKIN = rgb("#e58f86");
const DEEP_SKIN = rgb("#8a3a3c");
const EAR_EDGE = rgb("#f6b9a6");
const NOSE_TOP = rgb("#f7b3a8");
const LIP = rgb("#4a2226");
const LASH = LIP.map((value) => value * 0.4) as Color;
const WHITE: Color = [1, 1, 1];
const TOE_GAP: Color = [0.42, 0.38, 0.38];

const furRoughness = 0.86;

function putGrey(paint: Paint, strength: number) {
  const tone = clamp(strength);
  put(paint, [tone, tone, tone]);
  paint.rough = furRoughness;
}

/** Кожа внутри уха: в глубине она темнее, а у края светлее. */
function shadeEar(skin: Paint, { x, y, z }: Spot) {
  const { along, rim } = earAt(abs(x), y, z);
  over(skin, DEEP_SKIN, step(0.1, -0.02, along) * 0.75 + step(0.0, -0.05, rim) * 0.25);
  over(skin, EAR_EDGE, step(-0.03, -0.008, rim) * 0.5);
}

/** Кожа носа: сверху она светлее, а ноздри тёмные. */
function shadeNose(skin: Paint, { x, y }: Spot) {
  over(skin, NOSE_TOP, step(0.568, 0.582, y) * 0.6);
  over(skin, DEEP_SKIN, exp(-((abs(x) - 0.0125) ** 2 / 0.00003 + (y - 0.565) ** 2 / 0.00002)));
}

/** Голая кожа. Нос влажный, поэтому блестит сильнее ушей и подушечек. */
function paintSkin(paint: Paint, spot: Spot, piece: string) {
  const share = skinAt(piece, [spot.x, spot.y, spot.z]);
  if (share <= 0.01) return;
  const isHead = piece === headPiece;
  const [r, g, b] = SKIN;
  const skin: Paint = { r, g, b, rough: isHead && spot.y < 0.7 ? 0.38 : 0.6, metal: 0 };
  if (isHead && spot.y > 0.75) shadeEar(skin, spot);
  else if (isHead) shadeNose(skin, spot);
  over(paint, [skin.r, skin.g, skin.b], share);
  paint.rough = mix(paint.rough, skin.rough, share);
}

/** Тёмные точки, откуда растут усы. */
const whiskerRoots = [
  [0.05, 0.541],
  [0.066, 0.535],
  [0.057, 0.527],
  [0.074, 0.521],
  [0.047, 0.522],
] as const;

function paintMouth(paint: Paint, { x, y, z }: Spot) {
  if (y >= 0.6) return;
  const mouth = toMouth(x, y);
  over(paint, LIP, exp((-mouth * mouth) / 0.000014) * step(0.33, 0.36, z) * 0.95);
  for (const [rootX, rootY] of whiskerRoots) {
    const away = sqrt((abs(x) - rootX) ** 2 + (y - rootY) ** 2);
    over(paint, LIP, step(0.0045, 0.002, away) * 0.55);
  }
}

/** Вокруг глаза идёт тёмный ободок, а за ним светлый. */
function paintEyeRim(paint: Paint, { x, y, z }: Spot) {
  const { X: u, Y, Z: ahead } = eye.E.at(abs(x), y, z);
  const near = step(-0.01, 0.03, ahead);
  if (near === 0 || eye.slit(u, Y) >= 0.06) return;
  const away = fromEdge(u, Y);
  over(paint, LASH, step(0.0125, 0.0055, away) * near * 0.97);
  over(paint, WHITE, step(0.036, 0.018, away) * step(0.0125, 0.019, away) * near * 0.35);
}

/** Тёмные промежутки между пальцами. */
function paintToes(paint: Paint, { x, y, z }: Spot) {
  if (y >= 0.05) return;
  const paw = z > 0 ? frontPaw : backPaw;
  for (const gap of [-0.024, 0, 0.024]) {
    const line = exp(-((abs(x) - paw.x - gap) ** 2) / 0.000008);
    const share = line * step(paw.z + 0.035, paw.z + 0.055, z) * step(0.045, 0.03, y) * 0.7;
    over(paint, TOE_GAP, share);
  }
}

/** Краска шерсти на голове или туловище. `contrast` говорит, насколько видны волоски. */
export function furPaint(piece: string, contrast: number) {
  const hairs = hairsOf(piece);
  return (spot: Spot, paint: Paint) => {
    const { x, y, z, wideRidge } = spot;
    putGrey(
      paint,
      0.8 + hairs(x, y, z) * contrast + clamp(wideRidge) * 0.12 - clamp(-wideRidge) * 0.2,
    );
    paint.metal = 0;
    paintSkin(paint, spot, piece);
    if (piece !== headPiece) {
      paintToes(paint, spot);
    } else if (z > 0.1) {
      paintMouth(paint, spot);
      paintEyeRim(paint, spot);
    }
  };
}

/** Веко рисуем шерстью, а там, где веки сходятся, идёт тёмная дуга ресниц. */
export function lidPaint(side: 1 | -1) {
  const hairs = hairsOf(headPiece);
  return ({ x, y, z }: Spot, paint: Paint) => {
    const { X: u, Y } = eye.E.at(x * side, y, z);
    const aboveSeam = Y - lidSeam(u);
    putGrey(
      paint,
      0.8 + hairs(x, y, z) * 0.22 - 0.1 * step(0.03, 0.0, aboveSeam) * step(-0.002, 0.0, aboveSeam),
    );
    over(
      paint,
      LASH,
      step(0.0052, 0.0028, abs(aboveSeam)) * step(eye.w + 0.003, eye.w - 0.006, abs(u)),
    );
  };
}
