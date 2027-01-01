import type { Shape } from "../../build/model-description.ts";

/** Складывает несколько тел в одно без плавного перехода. */
export const nearest =
  (...shapes: Shape[]): Shape =>
  (x, y, z) => {
    let distance = Number.POSITIVE_INFINITY;
    for (const shape of shapes) distance = Math.min(distance, shape(x, y, z));
    return distance;
  };
