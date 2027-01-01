import type { Shape } from "../../build/model-description.ts";

const { abs } = Math;

/** Ставит такое же тело с другой стороны гнома. */
export const onBothSides =
  (shape: Shape): Shape =>
  (x, y, z) =>
    shape(abs(x), y, z);
