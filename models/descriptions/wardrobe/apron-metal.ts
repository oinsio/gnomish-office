// Латунь на фартуке: пряжки, заклёпки, шестерёнка, колесо вентиля и медальоны.
import { type Frame, inFrame, landOn } from "../../build/geometry/frame.ts";
import {
  box,
  disc,
  ellipsoid,
  gear,
  ring,
  sphere,
  tube,
  withinShare,
} from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { nearest } from "../gnomes/nearest.ts";
import { brass, buckle, type Palette } from "../paint.ts";
import { type ApronPiece, fitByHeight } from "./apron-piece.ts";
import type { ApronStyle } from "./apron-styles.ts";
import { type ApronSheet, bib, bibTop, strapX } from "./apron-top.ts";
import { onBothSides } from "./repeated-shapes.ts";

const { atan2, cos, max, min, PI, sin, sqrt } = Math;

/** Заклёпка: выпуклая шляпка на тонком диске. */
export const stud = (radius: number): Shape =>
  nearest(
    ellipsoid([0, 0, 0.002], [radius, radius, radius * 0.75]),
    disc([0, 0, 0.001], radius * 1.35, 0.003, 0.002),
  );

/** Сажает предмет на подол: под каким углом вокруг тела и на какой высоте. */
export const landOnHem = (shape: Shape, angle: number, y: number): Frame =>
  landOn(shape, [sin(angle) * 0.9, y, cos(angle) * 0.9], [-sin(angle), 0, -cos(angle)]);

/** Места заклёпок на подоле: угол вокруг тела и высота. */
function hemStudPlaces({ end, hasBib, hasTrim }: ApronStyle): [angle: number, y: number][] {
  const corners: [number, number][] = [
    [-0.98, 0.9],
    [0.98, 0.9],
    [-0.98, end + 0.055],
    [0.98, end + 0.055],
  ];
  const sides: [number, number][] = [
    [-0.93, 0.77],
    [0.93, 0.77],
  ];
  const bottom: [number, number][] = [
    [-0.5, end + 0.012],
    [0, end + 0.008],
    [0.5, end + 0.012],
  ];
  return [...corners, ...(hasBib ? sides : []), ...(hasTrim ? bottom : [])];
}

const medal = (): Shape =>
  nearest(
    disc([0, 0, 0.008], 0.034, 0.009, 0.004),
    box([0, 0.03, 0.006], [0.026, 0.014, 0.007], 0.003),
    sphere([0, 0, 0.012], 0.0165),
    ring([0, 0, 0.016], 0.0265, 0.0045),
  );

/** Колесо вентиля: обод, шесть спиц и ступица. Ручек по краю нет, поэтому на штурвал оно не похоже. */
function valveWheel(): Shape {
  const radius = 0.043;
  const spoke = box([0.022, 0, 0.015], [0.022, 0.0042, 0.004], 0.002);
  const spokes: Shape = (x, y, z) => {
    const aside = sqrt(x * x + y * y);
    const angle = withinShare(atan2(y, x), PI / 3);
    return max(spoke(aside * cos(angle), aside * sin(angle), z), aside - radius);
  };
  const pocketCorners = [
    sphere([-0.05, 0.054, 0.004], 0.0075),
    sphere([0.05, 0.054, 0.004], 0.0075),
    sphere([-0.05, -0.054, 0.004], 0.0075),
    sphere([0.05, -0.054, 0.004], 0.0075),
  ];
  const rim = ring([0, 0, 0.016], radius, 0.0075);
  const hub = disc([0, 0, 0.014], 0.0125, 0.011, 0.004);
  return nearest(rim, spokes, hub, ...pocketCorners);
}

const raised =
  (shape: Shape, height: number): Shape =>
  (x, y, z) =>
    shape(x, y, z - height);

/** Размеры пряжки на лямке. */
function strapBuckle({ hasBib, hasValve }: ApronStyle): Shape {
  if (!hasBib) return buckle(0.03, 0.026);
  return hasValve ? buckle(0.04, 0.02) : buckle(0.04, 0.028);
}

/** Высота, на которой стоят пряжка и то, чем лямка прикреплена к фартуку. */
function strapHeights({ hasBib, hasValve }: ApronStyle): { clasp: number; pin: number } {
  if (hasValve) return { clasp: 1.288, pin: 1.158 };
  return hasBib ? { clasp: 1.232, pin: bibTop - 0.012 } : { clasp: 1.12, pin: 0.985 };
}

type Landing = (x: number, y: number) => Frame;

/** Латунь на лямках. Она одинаковая слева и справа. */
function strapMetal(style: ApronStyle, onChest: Landing): Shape[] {
  const { clasp, pin } = strapHeights(style);
  const pinPlace = onChest(strapX, pin);
  const claspShape = inFrame(onChest(strapX, clasp), strapBuckle(style));
  if (style.hasValve) {
    // Рамка, кольцо и медальон на лямках.
    const ringOnStrap = nearest(
      ring([0, 0, 0.012], 0.031, 0.0068),
      box([0, 0.036, 0.008], [0.017, 0.009, 0.009], 0.004),
    );
    const eyelet = tube([0, 0, 0.007], 0.0185, [0.0115, 0.008], 0.004);
    return [claspShape, inFrame(onChest(strapX, 1.232), ringOnStrap), inFrame(pinPlace, eyelet)];
  }
  const pinShape = style.hasMedals ? medal() : sphere([0, 0, 0.004], 0.014);
  return [claspShape, inFrame(pinPlace, pinShape)];
}

/** Латунь, которая есть только у своего фартука: шестерёнка, вентиль или заклёпки кармана. */
function specialMetal(style: ApronStyle, onChest: Landing, skirt: Shape): Shape[] {
  if (style.hasGear) {
    return [inFrame(landOnHem(skirt, -0.42, 0.7), raised(gear(0.055, 0.0085), 0.012))];
  }
  if (style.hasValve) return [inFrame(onChest(0.085, 1.062), valveWheel())];
  if (!style.hasTrim) return [];
  return [
    inFrame(landOnHem(skirt, -0.1, 0.715), raised(gear(0.082, 0.011, 9), 0.014)),
    inFrame(onChest(-0.074, 1.022), stud(0.0095)),
    inFrame(onChest(0.074, 1.022), stud(0.0095)),
    inFrame(onChest(0, 1.09), stud(0.0095)),
  ];
}

/** Чем больше на фартуке латуни, тем больше ей нужно треугольников. */
function metalTriangles({ hasTrim, hasValve, hasGear, hasMedals }: ApronStyle): number {
  if (hasTrim) return 3024;
  if (hasValve) return 3312;
  if (hasGear) return 1872;
  return hasMedals ? 1656 : 1224;
}

export function metalPiece(
  style: ApronStyle,
  metal: Palette,
  { straps, skirt }: { straps: ApronSheet; skirt: ApronSheet },
): ApronPiece {
  const front: Shape = style.hasBib
    ? (x, y, z) => min(bib.shape(x, y, z), straps.shape(x, y, z))
    : straps.shape;
  const onChest: Landing = (x, y) => landOn(front, [x, y, 0.8], [0, 0, -1]);
  const studs = hemStudPlaces(style).map(([angle, y]) =>
    inFrame(landOnHem(skirt.shape, angle, y), stud(0.0125)),
  );
  return {
    name: "заклёпки фартука",
    fit: fitByHeight,
    keep: true,
    rigid: true,
    shape: nearest(
      onBothSides(nearest(...strapMetal(style, onChest))),
      ...studs,
      ...specialMetal(style, onChest, skirt.shape),
    ),
    min: [-0.42, 0.55, -0.1],
    max: [0.42, 1.32, 0.42],
    step: 0.0052,
    triangleCount: metalTriangles(style),
    detail: 1.35,
    probe: 0.0008,
    paintSpot: (spot, paint) => brass(paint, spot, metal),
  };
}
