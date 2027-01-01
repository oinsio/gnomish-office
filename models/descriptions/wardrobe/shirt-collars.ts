// Вороты: отложной, высокий ворот водолазки, ворот свитера и кайма глубокого выреза.
import { clamp, mix } from "../../build/geometry/numbers.ts";
import { strip } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { cloth, over, rgb, stitch } from "../paint.ts";
import { lighten } from "./color-tones.ts";
import { ribbedCloth } from "./ribbed-cloth.ts";
import type { ShirtCut } from "./shirt-cut.ts";
import type { ShirtPiece } from "./shirt-piece.ts";

const { abs, atan2, exp, max, min, sin, sqrt } = Math;

/** Отложной воротник: коническая полоса вокруг шеи с двумя острыми уголками впереди. */
function foldedCollar({ color, print }: ShirtCut): ShirtPiece {
  const band = strip(0, 0.0085, 0.006);
  const collar: Shape = (x, y, z) => {
    const aside = sqrt(x * x + (z + 0.022) ** 2);
    const angle = abs(atan2(x, z + 0.022));
    const down = (1.385 - y) / 0.085;
    const radius = 0.112 + 0.07 * clamp(down, 0, 1.6) ** 1.1;
    const length = 0.07 + 0.05 * exp(-(((angle - 0.62) / 0.2) ** 2));
    const toOpening = (0.2 + 0.3 * clamp(down, 0, 1.4) - angle) * 0.13;
    return band((aside - radius) * 0.78, max(y - 1.392, 1.392 - y - length, toOpening));
  };
  return {
    name: "воротник",
    shape: collar,
    min: [-0.24, 1.22, -0.24],
    max: [0.24, 1.42, 0.24],
    step: 0.006,
    triangleCount: 648,
    detail: 1.05,
    keep: true,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      cloth(paint, spot, lighten(print(x, y + z * 0.6, z, color), 1.05));
    },
  };
}

/**
 * Ворот водолазки высокий: он закрывает шею и отвёрнут наружу, поэтому наверху у него мягкий сгиб.
 */
function turtleneck({ color }: ShirtCut): ShirtPiece {
  const inner = strip(0, 0.0125, 0.012);
  const outer = strip(0, 0.0135, 0.013);
  /** Шея наклонена вперёд. */
  const neckZ = (y: number) => -0.012 + 0.1 * (y - 1.33);
  const collar: Shape = (x, y, z) => {
    const aside = sqrt(x * x + (z - neckZ(y)) ** 2);
    const radius = mix(0.134, 0.112, clamp((y - 1.29) / 0.14)) + 0.0025 * sin(y * 60 + x * 9);
    const foldedEnd = 1.343 + 0.012 * sin(atan2(x, z) * 2 + 0.6);
    return min(
      inner(aside - radius, max(y - 1.462, 1.265 - y)),
      outer(aside - radius - 0.021, max(y - 1.446, foldedEnd - y)),
    );
  };
  const wave: Shape = (x, _y, z) => sin(atan2(x, z + 0.012) * 40);
  return {
    name: "ворот водолазки",
    shape: collar,
    relief: (x, y, z) => collar(x, y, z) - 0.0024 * wave(x, y, z),
    min: [-0.21, 1.24, -0.22],
    max: [0.21, 1.47, 0.2],
    step: 0.006,
    triangleCount: 1224,
    detail: 1.1,
    keep: true,
    paintSpot: ribbedCloth(color, wave, 0),
  };
}

/** Ворот свитера: плоское кольцо вокруг шеи, которое спереди опускается. */
function crewCollar({ color }: ShirtCut): ShirtPiece {
  const collar: Shape = (x, y, z) => {
    const aside = sqrt(x * x + (z + 0.012) ** 2);
    const top = 1.388 - 0.13 * max(0, z + 0.02);
    const height = (y - (top - 0.036)) / 0.036;
    const outside = sqrt(((aside - 0.121 - 0.004 * height) / 0.021) ** 2 + height * height);
    const inside = sqrt(((aside - 0.121) / 0.021) ** 2 + height * height);
    return max(outside * 0.021 - 0.021, 0) + min(inside - 1, 0) * 0.02;
  };
  const wave: Shape = (x, _y, z) => sin(atan2(x, z + 0.012) * 44);
  return {
    name: "ворот свитера",
    shape: collar,
    relief: (x, y, z) => collar(x, y, z) - 0.0032 * wave(x, y, z),
    min: [-0.18, 1.26, -0.18],
    max: [0.18, 1.43, 0.18],
    step: 0.006,
    triangleCount: 792,
    detail: 1.1,
    keep: true,
    paintSpot: ribbedCloth(color, wave),
  };
}

const COLLARS = { folded: foldedCollar, turtle: turtleneck, crew: crewCollar };

/** Край выреза: полоска ткани на самом теле вдоль границы выреза. */
function neckEdge({ body, neck }: ShirtCut, code: string): ShirtPiece {
  const color = rgb(code);
  const width = 0.017;
  const band = strip(0.004, 0.0085, 0.006);
  const fromMiddle: Shape = (x, y, z) => abs(neck(x, y, z) - width * 0.8);
  return {
    name: "кайма ворота",
    keep: true,
    shape: (x, y, z) => band(body(x, y, z), fromMiddle(x, y, z) - width),
    min: [-0.24, 1.13, -0.24],
    max: [0.24, 1.42, 0.26],
    step: 0.0055,
    triangleCount: 1080,
    detail: 1.1,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      cloth(paint, spot, color);
      const seam = stitch(-fromMiddle(x, y, z) + width - 0.0225, x + y + z);
      over(paint, lighten(color, 1.8, 0.12), seam * 0.6);
    },
  };
}

export function collarPieces(shirt: ShirtCut): ShirtPiece[] {
  const { edge, collar } = shirt.style;
  return [
    ...(edge ? [neckEdge(shirt, edge)] : []),
    ...(collar === "none" ? [] : [COLLARS[collar](shirt)]),
  ];
}
