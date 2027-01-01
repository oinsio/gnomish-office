import { clamp, step } from "../../build/geometry/numbers.ts";
import type { Paint, Spot } from "../../build/model-description.ts";
import { type Color, over, rgb } from "../paint.ts";
import type { Ear } from "./ear.ts";
import type { EyeSocket } from "./eye-socket.ts";
import type { Look } from "./kinds.ts";
import { NECK } from "./knots.ts";
import { blush, litSkin } from "./skin-tones.ts";

const { abs, exp, max, sqrt } = Math;

const lidRed = rgb("#a94a26");
const lidCrease = rgb("#6b2412");
const lashDark = rgb("#3a120c");
const nostril = rgb("#5a1a10");

/** Плавный переход: от какого числа к какому он растёт. */
type Slope = [from: number, to: number];
const along = ([from, to]: Slope, value: number) => step(from, to, value);

/** Чем красят ухо. */
export type EarPaint = {
  /** Где ухо начинается: дальше от середины и выше шеи. */
  aside: Slope;
  height: Slope;
  blush: number;
  /** Раковина и самая глубокая её часть у корня уха. */
  shell: { color: Color; edge: Slope; share: number };
  deep: { color: Color; edge: Slope; along: Slope; share: number };
  /** Свет на гребнях. */
  light: [strength: number, share: number];
};

/** Красит уши: румянец, тёмная раковина и свет на гребнях. */
export function paintEars(paint: Paint, spot: Spot, ear: Ear, tones: EarPaint) {
  const { x, y, z, normal, wideRidge } = spot;
  const aside = abs(x);
  const onEar = along(tones.aside, aside) * along(tones.height, y);
  if (!onEar) return;
  over(paint, blush, onEar * tones.blush);
  const { toHollow, along: fromRoot } = ear.inShell(aside, y, z);
  const { shell, deep, light } = tones;
  // Тыльная сторона уха раковины не показывает.
  const inFront = step(-0.25, 0.3, normal[2]);
  over(paint, shell.color, along(shell.edge, toHollow) * shell.share * inFront);
  over(
    paint,
    deep.color,
    along(deep.edge, toHollow) * along(deep.along, fromRoot) * deep.share * inFront,
  );
  over(paint, litSkin, clamp(wideRidge * light[0]) * light[1]);
}

/** Тёмные ноздри. */
type Nostrils = { aside: number; width: number; height: number; tall: number; end: number };

export function paintNostrils(paint: Paint, { x, y, z }: Spot, nose: Nostrils, strength: number) {
  for (const side of [-1, 1]) {
    const across = ((x - side * nose.aside) / nose.width) ** 2;
    const up = ((y - NECK - nose.height) / nose.tall) ** 2;
    over(paint, nostril, exp(-(across + up)) * step(0.31, nose.end, z) * strength);
  }
}

/** Размеры губ на краске: половина ширины и высота каждой. */
type PaintedLips = { half: number; upper: number; lower: number };

/**
 * Насколько точка закрашена губой. `above` это высота над линией рта, а `bow` говорит, во сколько раз
 * верхняя губа здесь ниже из-за ложбинки.
 */
export function onLips(
  aside: number,
  above: number,
  { half, upper, lower }: PaintedLips,
  bow = 1,
): number {
  const height = sqrt(max(0, 1 - (aside / half) ** 2));
  const upperEdge = upper * height * bow;
  const lowerEdge = lower * height ** 0.8;
  return above > 0
    ? step(upperEdge + 0.0025, upperEdge - 0.0035, above)
    : step(lowerEdge + 0.004, lowerEdge - 0.005, -above);
}

/**
 * Красит веки: тени и складка, тёмный край у ресниц. У закрытых век краска верхнего тянется вниз до
 * места, где они сходятся.
 */
export function createLidPaint(eye: EyeSocket, isShut: boolean, shade?: Look["shade"]) {
  const shadow = shade && { color: rgb(shade[0]), strength: shade[1] };

  function paintUpperLid(paint: Paint, u: number, v: number, nearEye: number) {
    const above = v - eye.top(u);
    const start = isShut ? step(-0.003, 0.003, v - eye.seam(u)) : step(-0.004, 0.004, above);
    over(paint, lidRed, start * step(0.05, 0.026, above) * nearEye * 0.6);
    const shine = exp(-(((above - 0.023) / 0.01) ** 2));
    over(paint, litSkin, shine * step(0.8, 0.2, abs(u - 0.01) / eye.w) * 0.35 * nearEye);
    over(paint, lidCrease, exp(-(((above - 0.041) / 0.005) ** 2)) * nearEye * 0.6);
  }

  /** Линия, где сходятся закрытые веки, и свет над ней. */
  function paintSeam(paint: Paint, u: number, v: number) {
    const above = v - eye.seam(u);
    const aside = abs(u) / eye.w;
    over(paint, litSkin, exp(-(((above - 0.03) / 0.014) ** 2)) * step(1, 0.3, aside) * 0.5);
    over(paint, lashDark, exp(-((above / 0.0035) ** 2)) * step(1.1, 0.9, aside) * 0.9);
  }

  return (paint: Paint, { x, y, z }: Spot) => {
    const { X: u, Y, Z: forward } = eye.E.at(abs(x), y, z);
    const above = Y - eye.top(u);
    const below = eye.bottom(u) - Y;
    const aside = abs(u - 0.004) / eye.w;
    const inFront = step(-0.01, 0.03, forward);
    const nearEye = step(1.2, 0.7, aside) * inFront;
    if (shadow) {
      const onLid = step(-0.004, 0.004, above) * step(0.046, 0.012, above);
      over(paint, shadow.color, onLid * step(1.25, 0.85, aside) * inFront * shadow.strength);
    }
    paintUpperLid(paint, u, Y, nearEye);
    over(paint, blush, step(-0.004, 0.003, below) * step(0.034, 0.008, below) * nearEye * 0.35);
    if (isShut) return paintSeam(paint, u, Y);
    const toOpening = eye.slit(u, Y);
    over(paint, lashDark, step(0.0045, -0.001, toOpening) * nearEye * (Y > 0 ? 0.95 : 0.55));
  };
}
