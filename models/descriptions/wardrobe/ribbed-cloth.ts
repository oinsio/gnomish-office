import { step } from "../../build/geometry/numbers.ts";
import type { Piece, Shape } from "../../build/model-description.ts";
import { type Color, cloth, over } from "../paint.ts";
import { darken } from "./color-tones.ts";

/**
 * Краска связанной резинки. `wave` это волна рубчика от -1 до 1, а `shadowFrom` говорит, на какой её
 * высоте начинается тень.
 */
export const ribbedCloth =
  (color: Color, wave: Shape, shadowFrom = 0.1): Piece["paintSpot"] =>
  (spot, paint) => {
    cloth(paint, spot, color);
    const shadow = step(shadowFrom, -0.8, wave(spot.x, spot.y, spot.z));
    over(paint, darken(color, 0.4), shadow * 0.6);
    paint.rough = 0.97;
  };
