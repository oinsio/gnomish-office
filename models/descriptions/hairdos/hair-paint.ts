import { noise } from "../../build/geometry/noise.ts";
import { clamp, step } from "../../build/geometry/numbers.ts";
import { unit } from "../../build/geometry/vectors.ts";

const { exp, max, min, sin } = Math;

/** Цвет в числах от 0 до 255. */
type Ink = number[];

/** Краски волос: тёмная, основная, светлая и, если есть, краска кончиков. */
type Inks = [dark: Ink, base: Ink, light: Ink, tip?: Ink];

const inksOf = (codes: string[]) =>
  codes.map((code) => [1, 3, 5].map((at) => Number.parseInt(code.slice(at, at + 2), 16))) as Inks;

/** Насколько плотно ложатся краски. У белой бороды они чуть слабее по краям и ярче на кончиках. */
type Strength = { light: number; edge: number; tip: number };
const hairStrength: Strength = { light: 0.62, edge: 0.8, tip: 0.46 };
const beardStrength: Strength = { light: 0.75, edge: 0.7, tip: 0.62 };

/** Волоски разной толщины: тонкие, средние и крупные пучки. */
type Streaks = { fine: number; medium: number; big: number };

/** Место на рисунке одной пряди: поперёк неё и от корня к кончику. */
type Place = { across: number; along: number };

/** Полосы волосков. `seed` делает каждый рисунок непохожим на соседний. */
function streaksAt({ across, along }: Place, seed: number): Streaks {
  const bend = (across - 0.5) * (1 + 0.5 * along) + 0.06 * sin(along * 4 + seed);
  return {
    fine: noise(bend * 34, along * 1.7, seed),
    medium: noise(bend * 11, along * 1.5, seed + 9),
    big: noise(bend * 4.5, along * 1.2, seed + 20),
  };
}

const toEdge = ({ across }: Place) => min(across, 1 - across);

function colorAt(place: Place, { fine, medium, big }: Streaks, inks: Inks, strength: Strength) {
  const { along } = place;
  const [dark, base, light, tip] = inks;
  const color = [...base];
  const lay = (ink: Ink, density: number) => {
    const share = clamp(density);
    ink.forEach((value, channel) => {
      const before = color[channel] as number;
      color[channel] = before + (value - before) * share;
    });
  };
  const streak = clamp(0.5 + medium * 0.55 + fine * 0.2);
  lay(dark, step(0.3, 0, along) * 0.7);
  lay(dark, clamp(-medium * 1.3 - 0.12) * 0.62);
  lay(dark, clamp(-big * 1.2) * 0.4);
  // Блик лежит волнистой полосой поперёк пряди.
  const glare = exp(-(((along - 0.42 - big * 0.22 - medium * 0.12) / 0.17) ** 2));
  lay(light, glare * step(0.38, 0.85, streak) * strength.light);
  lay(light, clamp(fine * 1.1 - 0.35) * 0.2);
  lay(light, step(0.7, 1, along) * 0.22 * streak);
  lay(dark, step(0.13, 0, toEdge(place)) * strength.edge);
  lay(dark, clamp(-fine * 1.6 - 0.55) * 0.4);
  if (tip) lay(tip, step(0.62, 1, along + big * 0.12) * strength.tip);
  return color;
}

const heightAt = (place: Place, { fine, medium, big }: Streaks) =>
  medium * 0.5 + fine * 0.16 + big * 0.5 - step(0.06, 0, toEdge(place)) * 0.7;

/** Рельеф по высотам: куда смотрит поверхность в каждой точке картинки. */
function reliefOf(heights: Float32Array, size: number): Uint8Array {
  const relief = new Uint8Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const before = heights[y * size + max(0, x - 1)] as number;
      const after = heights[y * size + min(size - 1, x + 1)] as number;
      const facing = unit([(before - after) * 2.6, 0, 1]);
      relief.set(
        facing.map((value) => (value * 0.5 + 0.5) * 255),
        (y * size + x) * 3,
      );
    }
  }
  return relief;
}

const beardInks = ["#65739c", "#c2c8d8", "#fbfcff"];

/** Сколько рисунков прядей лежит рядом на картинке волос. */
export const stripCount = 4;

/** Картинка волос: цвет, рельеф и длина стороны в точках. */
export type HairPicture = { color: Uint8Array; normal: Uint8Array; size: number };

/**
 * Краска для прядей: в верхнем ряду картинки четыре рисунка волос, в нижнем четыре рисунка белой
 * бороды.
 */
export function hairPaint(colors: string[], size = 1024, beard = beardInks): HairPicture {
  const color = new Uint8Array(size * size * 3);
  const heights = new Float32Array(size * size);
  const rows = [
    { inks: inksOf(colors), strength: hairStrength },
    { inks: inksOf(beard), strength: beardStrength },
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const column = Math.floor((x * stripCount) / size);
      const row = Math.floor((y * 2) / size);
      const { inks, strength } = rows[row] as (typeof rows)[number];
      const place = { across: (x * stripCount) / size - column, along: (y * 2) / size - row };
      const streaks = streaksAt(place, column * 7.3 + row * 31);
      const pixel = y * size + x;
      color.set(colorAt(place, streaks, inks, strength), pixel * 3);
      heights[pixel] = heightAt(place, streaks);
    }
  }
  return { color, normal: reliefOf(heights, size), size };
}
