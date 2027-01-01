// Узоры ткани и вязки. На рукаве узор повёрнут вместе с тканью.
import { mix, step } from "../../build/geometry/numbers.ts";
import type { Shape } from "../../build/model-description.ts";
import { type Color, rgb } from "../paint.ts";

const { abs, atan2, cos, exp, floor, max, PI, sin, sqrt } = Math;

/** Высота, на которой вытянута рука. */
export const sleeveHeight = 1.284;

/** Граница рукава: плюс на рукаве, минус на туловище. */
export const toArmhole = (x: number, y: number): number => abs(x) - 0.205 - 1.1 * max(0, 1.19 - y);

/** Тонкая линия: 1 на ней и 0 поодаль. */
export const line = (distance: number, width: number): number => exp(-((distance / width) ** 2));

/** Часть числа после запятой: так узор повторяется. */
export const fraction = (value: number): number => value - floor(value);

/** Полоса узора: 1 между `from` и `to`. */
export const stripe = (value: number, [from, to]: [number, number], soft = 0.012): number =>
  step(from - soft, from + soft, value) * step(to + soft, to - soft, value);

const isOnSleeve = (x: number, y: number) => toArmhole(x, y) > 0 && y > 1.1;

/** Координаты ткани: поперёк нитей и вдоль. */
const onCloth = (x: number, y: number, z: number): [across: number, along: number] =>
  isOnSleeve(x, y)
    ? [atan2(z, y - sleeveHeight) * 0.1, abs(x) + 0.013]
    : [atan2(x, z * 1.2) * 0.235, y];

/** Петли ёлочкой. */
function stitches(across: number, along: number): number {
  const aside = abs(fraction(across / 0.0165) - 0.5) * 2;
  const row = fraction(along / 0.0135 + aside * 0.75);
  return 0.0021 * sqrt(max(0, sin(row * PI))) * step(0, 0.3, aside) * step(1, 0.72, aside);
}

/** Коса из двух жгутов. `aside` говорит, как далеко точка от её середины. */
function braid(aside: number, along: number): number {
  const turn = (along * PI * 2) / 0.082;
  let height = 0;
  for (const side of [1, -1]) {
    const toRope = (aside - side * 0.0125 * sin(turn)) / 0.0145;
    const top = 0.0075 + 0.002 * side * cos(turn);
    height = max(height, top * sqrt(max(0, 1 - toRope ** 2)));
  }
  return max(height, line(abs(aside) - 0.031, 0.0035) * 0.003);
}

/** Высота вязки: петли ёлочкой и две косы спереди. */
const braidedKnit: Shape = (x, y, z) => {
  const [across, along] = onCloth(x, y, z);
  const toBraid = abs(across) - 0.082;
  const hasBraid = !isOnSleeve(x, y) && z >= 0 && abs(toBraid) <= 0.036;
  return hasBraid ? braid(toBraid, along) : stitches(across, along);
};

/** Рубчик: ровные выпуклые полоски сверху вниз, а на рукаве вдоль руки. */
const ribbedKnit: Shape = (x, y, z) => {
  const [across] = onCloth(x, y, z);
  return 0.0022 * sqrt(max(0, sin((across / 0.0152) * PI * 2) * 0.5 + 0.5));
};

export type Knit = {
  /** Высота нити над тканью. */
  height: Shape;
  /** Насколько вязка толще ткани. */
  thickness: number;
  /** Ниже какой высоты лежит тень и насколько она тёмная. */
  shadow: { below: number; share: number };
  /** Между какими высотами начинается свет и насколько он сильный. */
  light: { from: number; to: number; share: number };
};

export const KNITS: Record<"braids" | "ribs", Knit> = {
  braids: {
    height: braidedKnit,
    thickness: 0.007,
    shadow: { below: 0.0011, share: 0.7 },
    light: { from: 0.0045, to: 0.009, share: 0.5 },
  },
  ribs: {
    height: ribbedKnit,
    thickness: 0.003,
    shadow: { below: 0.0015, share: 0.42 },
    light: { from: 0.0015, to: 0.0023, share: 0.2 },
  },
};

/** Нагрудный карман: минус внутри. */
export const toPocket = (x: number, y: number): number =>
  max(abs(x - 0.098) - 0.04, abs(y - 1.075) - 0.045 - 0.008 * (1 - abs(x - 0.098) / 0.04));

/** Меняет цвет нитки так, чтобы на ткани получился узор. */
export type Print = (x: number, y: number, z: number, color: Color) => Color;

const plaidThread: Color = [0.93, 0.82, 0.55];

const plaid: Print = (x, y, z, color) => {
  const [across, along] = onCloth(x, y, z);
  // На кармане клетка сдвинута, поэтому его видно.
  const shift = z >= 0 && toPocket(x, y) < 0 ? 0.021 : 0;
  const warp = fraction((across + shift) / 0.092);
  const weft = fraction((along + shift) / 0.092);
  const shadeOf = (place: number) => mix(1, 0.36, stripe(place, [0.08, 0.42]));
  const threadOf = (place: number) => stripe(place, [0.68, 0.73], 0.01);
  const shade = shadeOf(warp) * shadeOf(weft);
  const thread = max(threadOf(warp), threadOf(weft)) * 0.62;
  const [red, green, blue] = color;
  return [
    mix(red * shade, plaidThread[0], thread),
    mix(green * shade, plaidThread[1], thread),
    mix(blue * shade + 0.02 * (1 - shade), plaidThread[2], thread),
  ];
};

const pinstripeColor = rgb("#5f7f9c");

const pinstripe: Print = (x, y, z, color) => {
  const [across] = onCloth(x, y, z);
  const share = stripe(fraction(across / 0.019), [0.38, 0.62], 0.06) * 0.75;
  return color.map((value, channel) =>
    mix(value, pinstripeColor[channel] as number, share),
  ) as Color;
};

export const PRINTS = { plaid, pinstripe };

/** Ткань без узора. */
export const plainCloth: Print = (_x, _y, _z, color) => color;
