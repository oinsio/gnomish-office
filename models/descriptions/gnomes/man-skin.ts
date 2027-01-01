import { layeredNoise } from "../../build/geometry/noise.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import type { Paint, Piece, Shape, Spot } from "../../build/model-description.ts";
import { type Color, over, put, rgb } from "../paint.ts";
import type { BeardBase } from "./beard-shapes.ts";
import type { FaceState, HeadShape } from "./head-shape.ts";
import { figureOf, type GnomeKind, type GnomeName, KINDS } from "./kinds.ts";
import { NECK } from "./knots.ts";
import { createLidPaint, type EarPaint, onLips, paintEars, paintNostrils } from "./skin-details.ts";
import { blush, deepSkin, litSkin } from "./skin-tones.ts";

const { abs, exp, sqrt } = Math;

const noseRed = rgb("#df4428");
const lipRed = rgb("#b8402c");
const mouthDark = rgb("#4a140f");

const ears: EarPaint = {
  aside: [0.31, 0.36],
  height: [NECK - 0.02, NECK + 0.05],
  blush: 0.38,
  shell: { color: rgb("#c2553a"), edge: [0.012, -0.012], share: 0.72 },
  deep: { color: rgb("#7e2a1e"), edge: [0, -0.02], along: [0.2, 0.04], share: 0.6 },
  light: [0.8, 0.3],
};

const paintedLips = { half: 0.06, upper: 0.0145, lower: 0.024 };

/** Насколько точка близка к кончику носа. */
const nearNose = ({ x, y, z }: Spot, nose: number) =>
  exp((-(x * x + (y - NECK - 0.14) ** 2) / (0.0011 + nose * 0.04)) * 0.8) * step(0.27, 0.35, z);

/** Румянец на носу и щеках, а ещё блик на носу. */
function paintGlow(paint: Paint, spot: Spot, nose: number, redness: number) {
  const { x, y, z } = spot;
  over(paint, noseRed, nearNose(spot, nose) * redness);
  const shine = exp(-((x - 0.018) ** 2 + (y - NECK - 0.172 - nose * 0.2) ** 2) / 0.00022);
  over(paint, litSkin, shine * step(0.3, 0.36, z) * 0.65);
  const cheek = exp(-((abs(x) - 0.19) ** 2 * 55 + (y - NECK - 0.115) ** 2 * 110));
  over(paint, blush, cheek * step(0.05, 0.2, z) * 0.46);
}

/** Красит сомкнутые губы. `strength` говорит, насколько они красные. */
function paintLips(paint: Paint, { x, y }: Spot, head: HeadShape, strength: number) {
  const { aboveMouth, mouthHalf } = head;
  const aside = abs(x);
  const above = aboveMouth(x, y);
  const withinMouth = step(1.08, 0.9, aside / mouthHalf);
  over(paint, lipRed, onLips(aside, above, paintedLips) * withinMouth * strength);
  const line = exp((-above * above) / 0.000012);
  over(paint, mouthDark, line * step(1.1, 0.5, aside / mouthHalf) * 0.92);
  const corner = ((aside - mouthHalf) / 0.014) ** 2 + (above / 0.014) ** 2;
  over(paint, deepSkin, exp(-corner) * 0.5);
  over(paint, litSkin, exp(-((x * x) / 0.0004 + (above + 0.014) ** 2 / 0.00003)) * 0.4);
}

/** Чем кожа одного гнома отличается от кожи другого. */
type ManTones = {
  nose: number;
  lips: number;
  /** Насколько темны глазницы. */
  sockets: number;
  hasNostrils: boolean;
};

function tonesOf(name: GnomeName): ManTones {
  const isOld = figureOf(name) === "elder";
  // У деда усы закрывают и губы, и ноздри.
  const isHidden = name === "elder";
  return {
    nose: isOld ? 0.8 : 0.72,
    lips: isHidden ? 0.3 : 0.42,
    sockets: isOld ? 0.24 : 0.14,
    hasNostrils: !isHidden,
  };
}

/** Тени в складках кожи и на шее. */
function paintShadows(paint: Paint, { y, z, wideRidge }: Spot) {
  over(paint, deepSkin, clamp(-wideRidge * 0.9) * 0.35);
  over(paint, deepSkin, step(NECK + 0.03, NECK - 0.05, y) * 0.4 * step(0.2, 0.1, z));
}

/** Край короткой бороды мягкий: рядом с ней сквозь кожу проступает щетина. */
function createStubble(gnome: GnomeKind, beard: Shape, mouth: (x: number, y: number) => number) {
  const skin = rgb(gnome.skin);
  const color = rgb(gnome.hair[1] as string).map((value, at) =>
    mix(value, skin[at] as number, 0.3),
  ) as Color;
  return (paint: Paint, { x, y, z }: Spot, spots: number) => {
    if (z <= 0) return;
    const nearBeard = step(0.04, 0.004, beard(x, y, z)) * (0.6 + 0.4 * clamp(spots));
    over(paint, color, nearBeard * step(0.004, 0.024, mouth(x, y)));
  };
}

/**
 * Кожа под широкой бородой закрашена её цветом. Рука отводит пряди вместе с основой, и без краски
 * открылся бы голый подбородок.
 */
function createUnderBeard({ shape, tones }: BeardBase) {
  const color = rgb(tones[0]);
  return (paint: Paint, { x, y, z }: Spot) => over(paint, color, step(0, -0.008, shape(x, y, z)));
}

/** Краска кожи у бороды. У седого гнома её нет. */
function createBeardPaint(gnome: GnomeKind, { beard, laugh }: HeadShape) {
  if (beard && laugh) return createStubble(gnome, beard.shape, laugh.mouth);
  if (beard && gnome.chin === "wide") return createUnderBeard(beard);
  return undefined;
}

/** Кожа гнома. `isShut` говорит, что глаза закрыты. */
export function manSkin(
  head: HeadShape,
  name: GnomeName,
  { isShut, isCalm }: { isShut: boolean } & Pick<FaceState, "isCalm">,
): Piece["paintSpot"] {
  const gnome = KINDS[name];
  const tones = tonesOf(name);
  const skin = rgb(gnome.skin);
  const hairRoot = rgb(gnome.hair[1] as string).map((value) => value * 0.45) as Color;
  const nostrils = {
    aside: gnome.nose * 0.5,
    width: 0.011,
    height: 0.112,
    tall: 0.007,
    end: 0.34,
  };
  const paintLids = createLidPaint(head.eye, isShut);
  const openMouth = isCalm ? undefined : head.laugh;
  const paintAtBeard = createBeardPaint(gnome, head);

  function paintClosedMouth(paint: Paint, spot: Spot) {
    if (spot.z <= 0.12 || spot.y >= NECK + 0.2) return;
    paintLips(paint, spot, head, tones.lips);
    if (tones.hasNostrils) paintNostrils(paint, spot, nostrils, 0.7);
  }

  /** Красит рот. Отвечает, осталась ли в точке кожа: нутро открытого рта дальше красить не нужно. */
  function paintMouth(paint: Paint, spot: Spot): { isSkin: boolean } {
    const { x, y, z } = spot;
    if (!openMouth) {
      paintClosedMouth(paint, spot);
      return { isSkin: true };
    }
    if (z <= 0.08 || y >= NECK + 0.2) return { isSkin: true };
    const depth = -head.bare(x, y, z);
    openMouth.paintMouth(paint, spot, depth);
    return { isSkin: !openMouth.isBehindLips(spot, depth) };
  }

  function paintEyes(paint: Paint, spot: Spot) {
    const toEye = sqrt((abs(spot.x) - 0.155) ** 2 + (spot.y - NECK - 0.25) ** 2);
    over(paint, deepSkin, step(0.165, 0.1, toEye) * tones.sockets);
    paintLids(paint, spot);
  }

  return (spot, paint) => {
    const { x, y, z } = spot;
    const spots = layeredNoise(x * 8, y * 8, z * 8);
    put(paint, skin);
    over(paint, litSkin, clamp(spots * 0.5 + 0.05));
    over(paint, litSkin, step(0.3, 0.5, y - NECK) * 0.14 * step(0, 0.2, z));
    paintGlow(paint, spot, gnome.nose, tones.nose);
    paintEars(paint, spot, head.ear, ears);
    if (!paintMouth(paint, spot).isSkin) return;
    if (z > 0.05) paintEyes(paint, spot);
    paintShadows(paint, spot);
    if (head.hasHairRoots(spot, 0.1)) over(paint, hairRoot, 0.9);
    paintAtBeard?.(paint, spot, spots);
    paint.rough = 0.56 - nearNose(spot, gnome.nose) * 0.16;
  };
}
