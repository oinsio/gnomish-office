import { createRandom, layeredNoise } from "../../build/geometry/noise.ts";
import { clamp, step } from "../../build/geometry/numbers.ts";
import type { Paint, Piece, Spot } from "../../build/model-description.ts";
import { over, put, rgb } from "../paint.ts";
import type { HeadShape } from "./head-shape.ts";
import type { GnomeKind, Look } from "./kinds.ts";
import { NECK } from "./knots.ts";
import { createLidPaint, type EarPaint, onLips, paintEars, paintNostrils } from "./skin-details.ts";
import { blush, deepSkin, litSkin } from "./skin-tones.ts";

const { abs, exp } = Math;

const noseRed = rgb("#e0452a");
const cheekRed = rgb("#de5638");
const mouthDark = rgb("#4a120f");
const freckleBrown = rgb("#8f3512");
const foldRed = rgb("#b0452a");
const jawRed = rgb("#d9603a");

const ears: EarPaint = {
  aside: [0.3, 0.35],
  height: [NECK - 0.04, NECK + 0.03],
  blush: 0.34,
  shell: { color: rgb("#b23c1f"), edge: [0.012, -0.014], share: 0.72 },
  deep: { color: rgb("#5e1a10"), edge: [0, -0.024], along: [0.24, 0.03], share: 0.66 },
  light: [0.9, 0.45],
};

const nostrils = { aside: 0.0175, width: 0.0085, height: 0.115, tall: 0.006, end: 0.33 };

/** Веснушка: место, радиус и насколько она тёмная. */
type Freckle = { x: number; y: number; radius: number; strength: number };

/** Веснушки на щеках и на переносице. */
function scatterFreckles(): Freckle[] {
  const random = createRandom(5);
  const freckles: Freckle[] = [];
  while (freckles.length < 46) {
    const x = (random() * 2 - 1) * 0.26;
    const height = 0.115 + random() * 0.085;
    const isNearMiddle = abs(x) < 0.05;
    if (isNearMiddle && random() < 0.6) continue;
    const isOnCheek = ((abs(x) - 0.15) / 0.11) ** 2 + ((height - 0.155) / 0.045) ** 2 < 1;
    const isOnNose = isNearMiddle && height > 0.15;
    if (!isOnCheek && !isOnNose) continue;
    const radius = 0.0018 + random() * 0.0018;
    freckles.push({ x, y: NECK + height, radius, strength: 0.25 + random() * 0.35 });
  }
  return freckles;
}

function paintFreckles(paint: Paint, { x, y }: Spot, freckles: Freckle[]) {
  for (const { x: cx, y: cy, radius, strength } of freckles) {
    const away = ((x - cx) ** 2 + (y - cy) ** 2) / (radius * radius);
    if (away < 4) over(paint, freckleBrown, step(1.6, 0.5, away) * strength);
  }
}

/** Румянец: кончик носа, щёки и подбородок, а ещё блик на носу. */
function paintGlow(paint: Paint, { x, y, z }: Spot, { glow, cheek }: Look) {
  const inFront = step(0.04, 0.16, z);
  const tip = exp(-(x * x + (y - NECK - 0.144) ** 2) / 0.0021);
  over(paint, noseRed, tip * step(0.27, 0.34, z) * glow.nose);
  const across = ((abs(x) - 0.19) / 0.09) ** 2;
  const up = ((y - NECK - cheek[1] + 0.017) / 0.058) ** 2;
  over(paint, cheekRed, exp(-(across + up)) * inFront * glow.cheek);
  over(paint, blush, exp(-(x * x + (y - NECK) ** 2) / 0.003) * inFront * 0.16);
  const shine = exp(-((x + 0.012) ** 2 + (y - NECK - 0.163) ** 2) / 0.00013);
  over(paint, litSkin, shine * step(0.3, 0.36, z) * 0.75);
}

/** Красит губы. */
function createLipPaint({ lips }: Look, { aboveMouth, mouthHalf }: HeadShape) {
  const [code, upperShare, lowerShare] = lips.tone;
  const [tone, shine] = [rgb(code), rgb(lips.shine)];
  const [upper, lower] = lips.h;
  return (paint: Paint, { x, y }: Spot) => {
    const aside = abs(x);
    const above = aboveMouth(x, y);
    // Ложбинка над серединой верхней губы.
    const bow = 1 - lips.bow * exp((-x * x) / 0.00008);
    const onLip = onLips(aside, above, { half: lips.w, upper, lower }, bow);
    const share = above > 0 ? upperShare : lowerShare;
    over(paint, tone, onLip * share * step(1.02, 0.75, aside / lips.w));
    const shineAt = (x * x) / 0.00024 + (above + lower * 0.52) ** 2 / 0.00002;
    over(paint, shine, exp(-shineAt) * 0.65);
    const line = exp((-above * above) / 0.00001);
    over(paint, mouthDark, line * step(1.1, 0.5, aside / mouthHalf) * 0.92);
    const corner = ((aside - mouthHalf) / 0.012) ** 2 + (above / 0.012) ** 2;
    over(paint, deepSkin, exp(-corner) * 0.4);
    const underLip = (x * x) / 0.0012 + (above + lower + 0.017) ** 2 / 0.00012;
    over(paint, deepSkin, exp(-underLip) * 0.28);
  };
}

/** Тени в складках кожи, на шее и на подбородке. */
function paintShadows(paint: Paint, { y, z, wideRidge }: Spot) {
  over(paint, foldRed, clamp(-wideRidge * 0.8) * 0.4);
  over(paint, foldRed, step(NECK + 0.03, NECK - 0.06, y) * 0.4 * step(0.24, 0.1, z));
  over(paint, jawRed, step(0.24, 0.06, y - NECK) * step(0.04, 0.16, z) * 0.24);
}

/** Кожа гномки. `isShut` говорит, что глаза закрыты. */
export function ladySkin(
  head: HeadShape,
  gnome: GnomeKind,
  look: Look,
  isShut: boolean,
): Piece["paintSpot"] {
  const skin = rgb(gnome.skin);
  const hairRoot = rgb(gnome.hair[0] as string);
  const freckles = look.freckles ? scatterFreckles() : [];
  const paintLids = createLidPaint(head.eye, isShut, look.shade);
  const paintLips = createLipPaint(look, head);

  function paintFront(paint: Paint, spot: Spot) {
    if (spot.y < NECK + 0.2) paintLips(paint, spot);
    if (spot.y < NECK + 0.16) paintNostrils(paint, spot, nostrils, 0.75);
    paintLids(paint, spot);
    if (spot.y < NECK + 0.215) paintFreckles(paint, spot, freckles);
  }

  return (spot, paint) => {
    const { x, y, z } = spot;
    const inFront = step(0.04, 0.16, z);
    put(paint, skin);
    over(paint, litSkin, clamp(layeredNoise(x * 8, y * 8, z * 8) * 0.4 + 0.08) * 0.6);
    over(paint, litSkin, step(0.33, 0.5, y - NECK) * 0.12 * inFront);
    paintGlow(paint, spot, look);
    paintEars(paint, spot, head.ear, ears);
    if (inFront) paintFront(paint, spot);
    paintShadows(paint, spot);
    if (head.hasHairRoots(spot, 0.02)) over(paint, hairRoot, 0.85);
    const onNose = exp(-(x * x + (y - NECK - 0.145) ** 2) / 0.002) * step(0.3, 0.35, z);
    paint.rough = 0.58 - onNose * 0.16;
  };
}
