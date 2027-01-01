import { noise } from "../../build/geometry/noise.ts";
import { step } from "../../build/geometry/numbers.ts";
import type { PictureLayout } from "./choices.ts";
import {
  type CellSheet,
  drawCell,
  glaze,
  layOut,
  named,
  paler,
  softBlot,
  type Tint,
  type Tints,
  tints,
  toBlot,
} from "./picture-cells.ts";

const { abs, atan2, sqrt } = Math;

/** Краски кошачьих глаз: тёмный верх, середина и светлый низ. Имена те же, что в `choices.ts`. */
const KITTEN_IRISES: Record<string, Tints> = {
  green: tints("#06301c", "#1f8a4c", "#a6f08a"),
  amber: tints("#4a1c02", "#d07a0e", "#ffe07a"),
  blue: tints("#06235c", "#2f7fd6", "#a8e6ff"),
  copper: tints("#3c0f04", "#b0481a", "#ffb066"),
  lime: tints("#26340a", "#8aa51e", "#eaf58a"),
  grey: tints("#16303a", "#5a8c94", "#cdeee4"),
  yellow: tints("#4d3c05", "#d8b81f", "#fff08a"),
  olive: tints("#2c3512", "#8c9d4c", "#dfe8a2"),
};

/** Радиус радужки, если сторона рисунка равна единице. */
const irisRadius = 0.47;

/** Блики: место, насколько чёткий край и насколько плотная краска. */
const shines = [
  { at: [0.13, 0.17], size: [0.105, 0.115], core: 0.75, share: 1, tint: [255, 253, 246] },
  { at: [-0.13, -0.2], size: [0.052, 0.046], core: 0.5, share: 0.85, tint: [255, 250, 240] },
  { at: [0.05, -0.27], size: [0.03, 0.026], core: 0.4, share: 0.6, tint: [255, 250, 240] },
] satisfies ({ core: number; share: number; tint: Tint } & Parameters<typeof toBlot>[2])[];

/** Глаз котёнка: радужка занимает его почти целиком, а зрачок большой и немного вытянут вверх. */
const kittenEye = ([dark, middle, light]: Tints, size: number) =>
  drawCell(size, 3, (across, down) => {
    const u = across - 0.5;
    const v = 0.5 - down;
    const angle = atan2(v, u);
    const away = sqrt(u * u + v * v) / irisRadius;
    const fibres = noise(angle * 8, away * 1.4, 3) * 0.55 + noise(angle * 21, away * 2, 8) * 0.45;
    const color: Tint = [...middle];
    glaze(color, light, step(0.12, -0.42, v) * 0.95 + fibres * 0.3);
    glaze(color, dark, step(-0.02, 0.42, v) * 0.9);
    glaze(color, dark, step(0.74, 1, away) * 0.85);
    // Светлое кольцо вокруг зрачка видно только снизу.
    const ring = abs(toBlot(u, v, { at: [0, 0], size: [0.24, 0.3] }) - 1.12);
    glaze(color, paler(light, 0.35), step(0.16, 0.02, ring) * step(0.1, -0.2, v) * 0.45);
    const toPupil = toBlot(u, v, { at: [0, 0], size: [0.225, 0.285] });
    glaze(color, [8, 5, 8], step(1.06, 0.94, toPupil));
    glaze(color, [10, 6, 8], step(0.9, 1.02, away));
    for (const { core, share, tint, ...blot } of shines) {
      glaze(color, tint, softBlot(u, v, blot, core) * share);
    }
    return color;
  });

/** Все цвета кошачьих глаз. */
export const kittenEyes = (layout: PictureLayout, size: number): CellSheet =>
  layOut(layout, size, 3, (name) => kittenEye(named(KITTEN_IRISES, name), size));
