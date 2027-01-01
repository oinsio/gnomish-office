// Ткань рубашки: складки, швы, карманы и узор.
import { step } from "../../build/geometry/numbers.ts";
import type { Paint, Shape, Spot } from "../../build/model-description.ts";
import { cloth, leather, over, stitch, THREAD } from "../paint.ts";
import { darken, lighten } from "./color-tones.ts";
import type { ShirtCut } from "./shirt-cut.ts";
import { frontOf } from "./shirt-front.ts";
import type { ShirtPiece } from "./shirt-piece.ts";
import { type Knit, line, toArmhole } from "./shirt-weave.ts";

const { abs, hypot, max } = Math;

/** Кожаная накладка на плече: минус внутри. В мастерской плечи протираются первыми. */
const toPatch: Shape = (x, y, z) => {
  const aside = max(abs(abs(x) - 0.2) - 0.05, 0);
  const ahead = max(abs(z + 0.005) - 0.05, 0);
  return max(hypot(aside, ahead) - 0.026, 1.272 - y);
};

/** Шов, которым рукав пришит к туловищу. */
const armholeSeam = (x: number, y: number) => (y > 1.1 ? line(toArmhole(x, y), 0.0028) : 0);

/** Шов кокетки на спине. `strength` говорит, насколько он заметен. */
const yokeSeam = (x: number, y: number, width: number, strength: number) =>
  strength * line(y - 1.262 - 0.05 * abs(x), width) * step(0.2, 0.18, abs(x));

/** Рельеф ткани на форме `shape`. */
function reliefOf(shirt: ShirtCut, shape: Shape): Shape {
  const { style, knit } = shirt;
  const front = frontOf(shirt);

  function raiseCloth(distance: number, x: number, y: number, z: number): number {
    if (knit) return distance - knit.height(x, y, z);
    if (z > 0) return front.raise(distance, x, y);
    return z < 0 ? distance + yokeSeam(x, y, 0.0025, 0.002) : distance;
  }

  return (x, y, z) => {
    const distance = shape(x, y, z) + 0.0028 * armholeSeam(x, y);
    const patch = style.hasPatches ? toPatch(x, y, z) : 0;
    if (patch >= 0) return raiseCloth(distance, x, y, z);
    return distance - 0.0045 * step(0, -0.004, patch) - 0.0014 * stitch(patch - 0.0075, x + z);
  };
}

function paintKnit(paint: Paint, { color }: ShirtCut, { shadow, light }: Knit, height: number) {
  over(paint, darken(color, 0.38), step(shadow.below, 0, height) * shadow.share);
  over(paint, lighten(color, 1.25, 0.05), step(light.from, light.to, height) * light.share);
  paint.rough = 0.97;
}

function paintFabric(shirt: ShirtCut) {
  const { style, color, print, knit } = shirt;
  const front = frontOf(shirt);

  function paintCloth(spot: Spot, paint: Paint) {
    const { x, y, z } = spot;
    if (knit) paintKnit(paint, shirt, knit, knit.height(x, y, z));
    else if (z < 0) over(paint, darken(color, 0.5), yokeSeam(x, y, 0.002, 1) * 0.45);
    else if (z > 0) front.paint(spot, paint);
  }

  return (spot: Spot, paint: Paint) => {
    const { x, y, z } = spot;
    cloth(paint, spot, print(x, y, z, color));
    over(paint, darken(color, 0.55), armholeSeam(x, y) * 0.4);
    if (style.hasPatches) {
      const patch = toPatch(x, y, z);
      if (patch < 0) {
        leather(paint, spot);
        over(paint, THREAD, stitch(patch - 0.0075, x + z) * 0.8);
        return;
      }
      over(paint, darken(color, 0.35), step(0.009, 0, patch) * 0.6);
    }
    paintCloth(spot, paint);
  };
}

/** Туловище рубашки и рукав ниже локтя сшиты из одной ткани. */
export function fabricPieces(shirt: ShirtCut): ShirtPiece[] {
  const fabric = (shape: Shape) => ({
    keep: true,
    shape,
    relief: reliefOf(shirt, shape),
    step: 0.0095,
    detail: 0.95,
    paintSpot: paintFabric(shirt),
  });
  return [
    {
      name: "рубашка",
      ...fabric(shirt.top),
      min: [-0.62, 0.84, -0.3],
      max: [0.62, 1.44, 0.3],
      triangleCount: 1944,
      apart: ["нарукавник", "край рукава", "предплечье", "краги", "ремешки краг", "перчатка"],
    },
    {
      name: "нарукавник",
      ...fabric(shirt.lowerSleeve),
      mirror: true,
      min: [0.3, 1.12, -0.18],
      max: [0.66, 1.45, 0.17],
      triangleCount: 374,
      apart: ["рубашка"],
    },
  ];
}
