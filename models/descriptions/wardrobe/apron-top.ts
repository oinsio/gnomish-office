// Верх фартука: лямки и нагрудник. Они лежат на туловище.
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { strip } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { fitting, torso } from "../gnomes/figure.ts";
import { KINDS } from "../gnomes/kinds.ts";
import { LEATHER, leather, over, stitch, THREAD } from "../paint.ts";
import { type ApronPiece, fitBody } from "./apron-piece.ts";
import type { ApronCloth, ApronStyle } from "./apron-styles.ts";
import { darkenLeather } from "./color-tones.ts";

const { abs, exp, max, min, sqrt } = Math;

/** Как далеко от середины груди лежит лямка. */
export const strapX = KINDS.boy.shoulder * 0.62 + 0.022;
/** Верхний край нагрудника. */
export const bibTop = 1.19;

export const body = torso(KINDS.boy);
const strapLeather = darkenLeather(0.82);

/** Расстояние до края на поверхности фартука. */
type FlatEdge = (x: number, y: number) => number;

/** Полоса ткани на туловище и расстояние до её края. */
export type ApronSheet = { shape: Shape; toEdge: Shape };

/** На спине лямки сходятся и перекрещиваются. */
const strapBackX = (y: number) => strapX - clamp((1.27 - y) * 0.62, 0, 0.25);

/** Лямки. У короткого фартука вместо нагрудника обычные подтяжки до пояса. */
export function apronStraps({ hasBib }: ApronStyle): ApronSheet {
  const width = hasBib ? 0.028 : 0.021;
  const lowest = hasBib ? 1.13 : 0.92;
  const band = strip(hasBib ? 0.031 : 0.02, 0.0085, 0.005);

  const toEdge: Shape = (x, y, z) => {
    const aside = abs(x);
    const isBehind = z < -0.02;
    const back = strapBackX(y);
    const toMiddle = isBehind
      ? min(abs(aside - back), abs(-aside - back)) * 0.87
      : abs(aside - strapX);
    const toNeck = sqrt(x * x + (z + 0.02) ** 2) - 0.085;
    return max(toMiddle - width, (isBehind ? 0.9 : lowest) - y, y - 1.37, -toNeck);
  };
  return { toEdge, shape: (x, y, z) => band(body(x, y, z), toEdge(x, y, z)) };
}

export function strapsPiece({ shape, toEdge }: ApronSheet): ApronPiece {
  const seam: Shape = (x, y, z) => stitch(toEdge(x, y, z) + 0.009, y + z);
  return {
    name: "лямки",
    fit: fitBody,
    curvy: fitting(torso, KINDS.girl),
    shape,
    relief: (x, y, z) => shape(x, y, z) - 0.0015 * seam(x, y, z),
    min: [-0.28, 0.87, -0.34],
    max: [0.28, 1.46, 0.32],
    step: 0.0075,
    triangleCount: 1368,
    detail: 0.85,
    paintSpot: (spot, paint) => {
      leather(paint, spot, strapLeather);
      over(paint, THREAD, seam(spot.x, spot.y, spot.z) * 0.75);
    },
  };
}

const bibWidth = (y: number) => mix(0.126, 0.188, step(1.2, 0.95, y));
const bibBand = strip(0.02, 0.009, 0.006);

const toBibEdge: Shape = (x, y, z) => max(abs(x) - bibWidth(y), y - bibTop, 0.9 - y, -z * 3);

export const bib: ApronSheet = {
  toEdge: toBibEdge,
  shape: (x, y, z) => bibBand(body(x, y, z), toBibEdge(x, y, z)),
};

/** Карман на груди: минус внутри. */
function chestPocket(style: ApronStyle): FlatEdge | undefined {
  if (style.hasValve) return (x, y) => max(abs(x - 0.082) - 0.062, abs(y - 1.062) - 0.066);
  if (style.hasTrim) return (x, y) => max(abs(x) - 0.092, abs(y - 1.062) - 0.056);
  if (!style.hasPatch) return undefined;
  const width = style.fabric ? 0.092 : 0.08;
  return (x, y) => max(abs(x) - width, abs(y - 1.065) - 0.05);
}

/** Клапан кармана, который посередине длиннее. Он есть у фартука с окантовкой. */
const toLid: FlatEdge = (x, y) => max(abs(x) - 0.097, abs(y - 1.098) - 0.026 + 0.1 * abs(x));

export function bibPiece(style: ApronStyle, cloth: ApronCloth): ApronPiece {
  const toPocket = chestPocket(style);
  const { hasTrim: hasLid } = style;

  const relief: Shape = (x, y, z) => {
    const edge = toBibEdge(x, y, z);
    let distance =
      bib.shape(x, y, z) -
      0.004 * step(-0.03, -0.024, edge) +
      0.003 * exp(-((edge + 0.031) ** 2) / 0.000005);
    if (toPocket) distance -= 0.004 * step(0.002, -0.002, toPocket(x, y));
    if (hasLid) distance -= 0.0045 * step(0.002, -0.002, toLid(x, y));
    return distance - 0.0016 * stitch(edge, x + y);
  };

  return {
    name: "нагрудник",
    fit: fitBody,
    curvy: fitting(torso, KINDS.girl),
    shape: bib.shape,
    relief,
    min: [-0.24, 0.88, 0],
    max: [0.24, 1.23, 0.33],
    step: 0.0075,
    triangleCount: 720,
    detail: 1.1,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      cloth.paint(paint, spot);
      over(paint, cloth.seam, stitch(toBibEdge(x, y, z), x + y) * 0.85);
      if (toPocket) over(paint, cloth.seam, stitch(toPocket(x, y) + 0.006, x + y) * 0.8);
      if (!hasLid) return;
      const lid = toLid(x, y);
      over(paint, LEATHER[1], step(-0.006, 0, lid) * step(0.004, 0, lid) * 0.5);
      over(paint, LEATHER[2], exp(-((lid - 0.004) ** 2) / 0.000008) * 0.7);
    },
  };
}
