import { noise } from "../../build/geometry/noise.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import type { PictureLayout } from "./choices.ts";
import {
  type CellSheet,
  drawCell,
  glaze,
  layOut,
  named,
  softBlot,
  type Tint,
  type Tints,
  tints,
} from "./picture-cells.ts";

const { abs, atan2, max, sqrt } = Math;

/** Краски радужек: тёмный край, середина и светлый низ. Имена те же, что в `choices.ts`. */
const IRISES: Record<string, Tints> = {
  teal: tints("#03242e", "#0c6a70", "#4fd6c0"),
  blue: tints("#041048", "#1146c4", "#62aaff"),
  violet: tints("#1c0640", "#5a22a8", "#b98cff"),
  green: tints("#08240a", "#2c7a24", "#9ade5a"),
  hazel: tints("#160d03", "#4c360f", "#94722c"),
  amber: tints("#3a1602", "#a8560c", "#ffc04a"),
  grey: tints("#141c26", "#4e6070", "#b4c6d2"),
  brown: tints("#140804", "#4a2412", "#96582a"),
  mist: tints("#171d18", "#5d6c5c", "#bccab2"),
};

/** Радиус радужки, если сторона рисунка равна единице. */
const irisRadius = 0.245;

/** Цвет радужки: сверху и по краю она тёмная, а книзу светится. `away` равно 1 на её краю. */
function irisTint([edge, middle, light]: Tints, v: number, away: number, angle: number): Tint {
  const fibres = noise(angle * 9, away * 1.6, 3) * 0.55 + noise(angle * 23, away * 2, 8) * 0.4;
  const lit = clamp(step(0.35, -0.85, v / irisRadius) * 0.95 + fibres * 0.35 - 0.08);
  const dark = clamp(
    step(0.68, 1, away) * 0.95 +
      step(0, 0.95, v / irisRadius) * 0.6 +
      step(0.66, 0.46, away) * 0.45,
  );
  return ([0, 1, 2] as const).map((axis) =>
    mix(mix(middle[axis], light[axis], lit), edge[axis], dark),
  ) as Tint;
}

/** Рисунок открытого глаза: белок, радужка, зрачок и блики. */
const openEye = (iris: Tints, size: number) =>
  drawCell(size, 3, (across, down) => {
    const u = across - 0.5;
    const v = 0.5 - down;
    const fromMiddle = sqrt(u * u + v * v);
    const away = fromMiddle / irisRadius;
    const color: Tint = [236, 228, 220];
    glaze(color, [206, 160, 146], step(0.3, 0.62, fromMiddle) * 0.6);
    glaze(color, [176, 170, 176], step(1.5, 1, away) * 0.35);
    if (away < 1.1) {
      glaze(color, irisTint(iris, v, away, atan2(v, u)), step(1.07, 0.97, away));
      glaze(color, [6, 4, 5], step(0.6, 0.54, away));
    }
    glaze(
      color,
      [255, 253, 246],
      softBlot(u, v, { at: [0.075, 0.105], size: [0.062, 0.066] }, 0.7),
    );
    glaze(
      color,
      [255, 236, 205],
      softBlot(u, v, { at: [-0.1, -0.11], size: [0.034, 0.03] }, 0.4) * 0.6,
    );
    return color;
  });

/** Где сходятся закрытые веки. */
const lidLine = (u: number) => -0.12 + 1.05 * u * u;
/** Где растут отдельные ресницы закрытого глаза. */
const lashPlaces = [-0.3, -0.19, -0.07, 0.07, 0.19, 0.3];

/** Насколько точка закрыта ресницей, которая растёт в месте `place`. */
function onLash(u: number, v: number, place: number): number {
  const share = (lidLine(place) - v) / 0.075;
  if (share <= -0.1 || share >= 1) return 0;
  const aside = abs(u - place - place * share * 0.32);
  return step(0.013, 0.007, aside * (1 + share * 0.8));
}

/** Рисунок закрытого глаза за стеклом: веко, складка над ним и тёмная дуга с ресницами. */
const shutEye = (size: number) =>
  drawCell(size, 3, (across, down) => {
    const u = across - 0.5;
    const v = 0.5 - down;
    const aboveLine = v - lidLine(u);
    const inEye = step(0.42, 0.34, abs(u));
    const color: Tint = [222, 146, 100];
    glaze(color, [250, 190, 142], step(0.2, 0.04, sqrt((u * 0.7) ** 2 + (v - 0.06) ** 2)));
    glaze(color, [150, 70, 42], step(-0.01, -0.16, aboveLine) * 0.55);
    const fold = step(0.03, 0.004, abs(v - 0.21 + 0.5 * u * u));
    glaze(color, [128, 52, 32], fold * inEye * 0.3);
    const line = step(0.027, 0.017, abs(aboveLine)) * inEye;
    glaze(color, [26, 10, 12], max(line, ...lashPlaces.map((place) => onLash(u, v, place))));
    return color;
  });

/** Все цвета глаз и закрытый глаз. */
export const eyeSheet = (layout: PictureLayout, size: number): CellSheet =>
  layOut(layout, size, 3, (name) =>
    name === "shut" ? shutEye(size) : openEye(named(IRISES, name), size),
  );
