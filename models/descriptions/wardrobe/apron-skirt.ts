// Подол фартука с карманами. Он висит свободно и расширяется книзу.
import { layeredNoise } from "../../build/geometry/noise.ts";
import { step } from "../../build/geometry/numbers.ts";
import { strip } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { flare } from "../gnomes/figure.ts";
import { KINDS } from "../gnomes/kinds.ts";
import { brass, over, stitch } from "../paint.ts";
import { type ApronPiece, fitByHeight, fitHem } from "./apron-piece.ts";
import type { ApronCloth, ApronStyle } from "./apron-styles.ts";
import { type ApronSheet, bib, bibTop, body } from "./apron-top.ts";

const { abs, atan2, cos, exp, max, min, sin } = Math;

/** Подол без волн. */
export const plainHem = flare(KINDS.boy);

/** Подол с волнами: чем ниже, тем они заметнее. */
const wavyHem: Shape = (x, y, z) =>
  plainHem(x, y, z) + 0.004 * sin(atan2(x, z) * 7 + 1) * step(0.9, 0.62, y);

/** Угол точки вокруг тела. Подол сплюснут спереди, поэтому Z растянута. */
export const aroundHem = (x: number, z: number): number => atan2(x, z * 1.12);

/** Подол обходит тело спереди и по бокам. `end` говорит, на какой высоте он кончается. */
export function apronSkirt({ end }: ApronStyle): ApronSheet {
  const band = strip(0, 0.0095, 0.006);
  const toEdge: Shape = (x, y, z) => {
    const angle = aroundHem(x, z);
    const toSide = (abs(angle) - (1.18 - 0.1 * step(0.9, 0.6, y))) * 0.24;
    return max(end - 0.012 * cos(angle * 2) - y, y - 0.93, toSide);
  };
  return { toEdge, shape: (x, y, z) => band(wavyHem(x, y, z), toEdge(x, y, z)) };
}

/** Карман на подоле. */
type Pouch = {
  /** Минус внутри кармана. */
  toEdge: (x: number, y: number) => number;
  /** Насколько видна нитка шва. */
  seam: (x: number, y: number) => number;
  /** Глубокий карман прошит посередине. */
  isDeep: boolean;
};

const valvePouch = (): Pouch => {
  const toEdge = (x: number, y: number) => max(abs(x - 0.1) - 0.088, abs(y - 0.735) - 0.075);
  const seam = (x: number, y: number) => stitch(toEdge(x, y) + 0.006, x + y) * 0.85;
  return { toEdge, seam, isDeep: false };
};

const deepPouch = (end: number): Pouch => {
  const toEdge = (x: number, y: number) => max(abs(x) - 0.175, max(y - 0.86, end + 0.075 - y));
  const seam = (x: number, y: number) => stitch(toEdge(x, y) + 0.004, x + y) * 0.75;
  return { toEdge, seam, isDeep: true };
};

/** Узкая полоса кожи, в которую вдевают инструмент. */
const narrowPouch = (): Pouch => {
  const middle = 0.825;
  const toEdge = (x: number, y: number) => max(abs(x) - 0.155, abs(y - middle) - 0.012);
  const seam = (x: number, y: number) =>
    stitch(abs(y - middle + 0.012) - 0.017, x + y) * 0.75 * step(0.16, 0.15, abs(x));
  return { toEdge, seam, isDeep: false };
};

function pouchOf({ hasValve, hasPouch, hasTools, fabric, end }: ApronStyle): Pouch | undefined {
  if (hasValve) return valvePouch();
  if (!hasPouch) return undefined;
  return fabric || hasTools ? deepPouch(end) : narrowPouch();
}

/** Рельеф кармана. */
function raisePouch({ toEdge, isDeep }: Pouch, distance: number, x: number, y: number): number {
  const edge = toEdge(x, y);
  const raised = distance - 0.005 * step(0.004, -0.001, edge);
  if (!isDeep) return raised;
  return raised + 0.0035 * exp(-(x * x) / 0.000012) * step(0, -0.01, edge);
}

export function skirtPiece(style: ApronStyle, cloth: ApronCloth, skirt: ApronSheet): ApronPiece {
  const pouch = pouchOf(style);
  const { shape, toEdge } = skirt;

  const relief: Shape = (x, y, z) => {
    const edge = toEdge(x, y, z);
    let distance = shape(x, y, z);
    if (z > 0) {
      distance -=
        0.0055 * step(-0.034, -0.028, edge) - 0.0035 * exp(-((edge + 0.036) ** 2) / 0.000005);
      if (pouch) distance = raisePouch(pouch, distance, x, y);
    }
    const grain = layeredNoise(x * 24, y * 24, z * 24, 2);
    return distance - 0.0016 * stitch(edge, x + y) + 0.0015 * grain;
  };

  return {
    name: "юбка фартука",
    fit: fitHem,
    keep: true,
    shape,
    relief,
    min: [-0.4, style.end - 0.055, -0.16],
    max: [0.4, 0.96, 0.4],
    step: 0.0085,
    triangleCount: 1296,
    detail: 1.15,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      cloth.paint(paint, spot);
      const edge = toEdge(x, y, z);
      if (edge > -0.03) over(paint, ...cloth.hem);
      over(paint, cloth.seam, stitch(edge, x + y) * 0.9);
      if (pouch && z > 0) over(paint, cloth.seam, pouch.seam(x, y));
    },
  };
}

/** Окантовка: латунная полоса по верху нагрудника и по краям подола. */
export function trimPiece({ end }: ApronStyle, skirt: ApronSheet): ApronPiece {
  const topBand = strip(0.0225, 0.0135, 0.004);
  const edgeBand = strip(0, 0.0135, 0.004);
  return {
    name: "окантовка",
    fit: fitByHeight,
    keep: true,
    shape: (x, y, z) => {
      const edge = skirt.toEdge(x, y, z);
      const toTop = max(bib.toEdge(x, y, z) - 0.004, bibTop - 0.032 - y);
      const toSide = max(edge - 0.004, -0.034 - edge, y - 0.885);
      return min(topBand(body(x, y, z), toTop), edgeBand(wavyHem(x, y, z), toSide));
    },
    min: [-0.42, end - 0.06, -0.16],
    max: [0.42, 1.23, 0.42],
    step: 0.0065,
    triangleCount: 1872,
    detail: 1.1,
    paintSpot: (spot, paint) => brass(paint, spot),
  };
}
