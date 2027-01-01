import type { Shape } from "../../build/model-description.ts";

const { abs, min } = Math;

/** Дальше этого предметов не бывает. */
const farAway = 9;

/** Складывает тела в одно. */
export const join =
  (shapes: Shape[]): Shape =>
  (x, y, z) => {
    let nearest = farAway;
    for (const shape of shapes) nearest = min(nearest, shape(x, y, z));
    return nearest;
  };

/** Ставит такое же тело с другой стороны гнома. */
export const onBothSides =
  (shape: Shape): Shape =>
  (x, y, z) =>
    shape(abs(x), y, z);
