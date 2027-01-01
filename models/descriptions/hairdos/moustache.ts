import { curve } from "../../build/geometry/curve.ts";
import { subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { NECK } from "../gnomes/knots.ts";
import type { StrandLayer } from "./strand-layer.ts";
import type { StrandLook } from "./strand-mesh.ts";

const middle: Vector = [0, NECK + 0.12, 0];

/**
 * Кладёт прядь усов. Путь дан для левой стороны, высота отсчитана от шеи. `side` равный -1 отражает
 * его.
 */
export type LayMoustache = (side: number, way: Vector[], look: StrandLook) => void;

export const createMoustache =
  ({ lay }: StrandLayer): LayMoustache =>
  (side, way, look) =>
    lay({
      path: curve(way.map(([x, y, z]) => [side * x, NECK + y, z])),
      facing: (point) => unit(subtract(point, middle)),
      segments: 15,
      root: 0.92,
      ...look,
    });
