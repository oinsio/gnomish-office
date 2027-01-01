import { smin } from "../../build/geometry/blend.ts";
import { step } from "../../build/geometry/numbers.ts";
import { ellipsoid } from "../../build/geometry/solids.ts";
import type { Vector } from "../../build/model-description.ts";

const { abs, exp } = Math;

type Lip = { height: number; size: Vector };

/** Губы. Высоты отсчитаны от линии, где они сходятся. */
export type LipMeasures = {
  /** Выше этого, если считать от шеи, губ уже нет. */
  reach: number;
  upper: Lip;
  lower: Lip;
  /** Складка между губами и ямки в уголках рта. */
  line: { depth: number; width: number };
  corners: { depth: number; width: number };
  /** Ямка под нижней губой. `above` говорит, насколько точка выше неё. */
  chinFold: { depth: number; width: number; height: number; above: (y: number) => number };
};

/** Сомкнутый рот. `half` это половина ширины улыбки, а `lipZ` говорит, где поверхность лица у губ. */
export function createLips(measures: LipMeasures, half: number, lipZ: number) {
  const { line, corners, chinFold } = measures;
  const upper = ellipsoid([0, measures.upper.height, lipZ - 0.012], measures.upper.size);
  const lower = ellipsoid([0, measures.lower.height, lipZ - 0.012], measures.lower.size);

  /** Добавляет губы к лицу. `q` это высота над линией рта. */
  const join = (toFace: number, x: number, q: number, z: number) =>
    smin(smin(toFace, upper(x, q, z), 0.012), lower(x, q, z), 0.014);

  /**
   * Глубина складки рта и ямки на подбородке. На сетке они слишком узкие и рвутся, поэтому живут только
   * в рельефе.
   */
  function folds(x: number, q: number): number {
    const aside = abs(x);
    return (
      line.depth * exp(-(q * q) / line.width) * step(1.08, 0.6, aside / half) +
      corners.depth * exp(-((aside - half) ** 2 + q * q) / corners.width) +
      chinFold.depth * exp(-((x * x) / chinFold.width + chinFold.above(q) ** 2 / chinFold.height))
    );
  }

  return { reach: measures.reach, join, folds };
}
