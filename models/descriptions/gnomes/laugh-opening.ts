import { smax } from "../../build/geometry/blend.ts";
import { NECK } from "./knots.ts";

const { sqrt } = Math;

/** Меньше этого наклон считаем нулевым, иначе пришлось бы делить на ноль. */
const almostFlat = 1e-6;

/** Приоткрытый рот: половина ширины, высота уголков, высота верхней губы, насколько открыт. */
export type LaughMeasures = [half: number, corners: number, upperLip: number, open: number];

/** Приоткрытый рот, если смотреть спереди. */
export function laughOpening([half, corners, upperLip, open]: LaughMeasures) {
  /** Край верхней губы: посередине ниже, к уголкам поднимается. */
  const top = (x: number) => NECK + upperLip + (corners - upperLip) * (x / half) ** 2;
  /** Расстояние до края рта: минус внутри. Снизу рот круглый, сверху почти прямой. */
  function mouth(x: number, y: number): number {
    const u = x / half;
    const v = (y - NECK - corners) / open;
    const distance = sqrt(u * u + v * v);
    const slope = sqrt((u / half) ** 2 + (v / open) ** 2);
    const toOval = slope < almostFlat ? -half : (distance * (distance - 1)) / slope;
    return smax(toOval, (y - top(x)) * 0.95, 0.012);
  }
  return { half, corner: NECK + corners, low: NECK + corners - open, top, mouth };
}

export type LaughOpening = ReturnType<typeof laughOpening>;
