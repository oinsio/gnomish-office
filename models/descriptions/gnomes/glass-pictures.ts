import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import type { PictureLayout } from "./choices.ts";
import {
  type Blot,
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

const { atan2, cos, max, sin, sqrt } = Math;

/** Стекло: глубина у оправы, толща и свечение, а ещё насколько оно густое. */
type Glass = { paints: Tints; density: number };

/** Краски стёкол. Имена те же, что в `choices.ts`. */
const GLASSES: Record<string, Glass> = {
  clear: { paints: tints("#0c2733", "#5f9fb4", "#b4f0ff"), density: 0.62 },
  blue: { paints: tints("#031a26", "#0f7896", "#22e4fa"), density: 1 },
  green: { paints: tints("#061d08", "#27802c", "#86f24e"), density: 1 },
  violet: { paints: tints("#120830", "#5238aa", "#a07cff"), density: 1 },
  yellow: { paints: tints("#2c1602", "#b87410", "#ffd23c"), density: 1 },
  red: { paints: tints("#2a0504", "#a82a1c", "#ff6e46"), density: 1 },
};

const white: Tint = [255, 255, 255];
const rimShadow: Tint = [3, 4, 6];

/** Рисует круглое стекло. Середина в начале координат, а `away` равно 1 у оправы. */
const drawGlass = (size: number, colorAt: (u: number, v: number, away: number) => number[]) =>
  drawCell(size, 4, (across, down) => {
    const u = across * 2 - 1;
    const v = 1 - down * 2;
    return colorAt(u, v, sqrt(u * u + v * v) / 0.94);
  });

/** Блик дугой вдоль оправы слева снизу. */
function onArc(u: number, v: number, away: number): number {
  const middle = -0.62;
  const angle = atan2(v, u);
  const aside = atan2(sin(angle - middle), cos(angle - middle)) / 0.75;
  return step(1, 0, sqrt(aside * aside + ((away - 0.74) / 0.05) ** 2));
}

/**
 * Стекло на глазах: по краю почти чёрное, в середине густое, слева снизу светится, а слева сверху белый
 * блик с ореолом. Глаз проступает сквозь него тёмным.
 */
const wornGlass = ({ paints: [deep, thick, glow], density }: Glass, size: number) => {
  const pale = paler(glow, 0.55);
  return drawGlass(size, (u, v, away) => {
    const color: Tint = [...thick];
    let opacity = 0.24 * density;
    /** Кладёт краску. Стекло под ней становится не прозрачнее, чем `least`. */
    function lay(tint: Tint, share: number, least: number) {
      glaze(color, tint, share);
      opacity += (max(opacity, least) - opacity) * clamp(share);
    }
    lay(deep, step(-0.1, 0.9, v * 0.75 + u * 0.45) * 0.8, 0.66);
    lay(deep, step(0.46, 0.9, away) * 0.75, 0.8);
    const lowGlow = { at: [-0.3, -0.46], size: [0.62, 0.36], turn: -0.45 } satisfies Blot;
    lay(glow, softBlot(u, v, lowGlow, 0.05) * 0.95, 0.82 * mix(0.8, 1, density));
    lay(pale, onArc(u, v, away) * 0.75, 0.62);
    const halo = { at: [-0.33, 0.35], size: [0.4, 0.33], turn: 0.7 } satisfies Blot;
    lay(pale, softBlot(u, v, halo, 0.1) * 0.62, 0.7);
    const shine = { at: [-0.34, 0.37], size: [0.17, 0.125], turn: 0.7 } satisfies Blot;
    lay(white, softBlot(u, v, shine, 0.62), 0.97);
    lay(white, softBlot(u, v, { at: [-0.08, 0.56], size: [0.05, 0.04] }, 0.4) * 0.8, 0.8);
    lay(rimShadow, step(0.83, 0.95, away) * 0.95, 0.95);
    return [...color, clamp(opacity) * 255];
  });
};

/** Стекло поднятых очков: за ним темно, поэтому видны только отражения. */
const raisedGlass = ({ paints: [deep, thick, glow] }: Glass, size: number) => {
  const dim = (tint: Tint, share: number) => tint.map((value) => value * share) as Tint;
  const base = dim(deep, 0.8);
  const shaded = dim(thick, 0.55);
  const pale = paler(glow, 0.5);
  return drawGlass(size, (u, v, away) => {
    const color: Tint = [...base];
    /** Кладёт размытое пятно отражения. */
    const reflect = (tint: Tint, blot: Blot, [core, share]: [number, number]) =>
      glaze(color, tint, softBlot(u, v, blot, core) * share);

    glaze(
      color,
      thick,
      step(0.95, 0.1, toBlot(u, v, { at: [0.12, -0.42], size: [0.75, 0.5] })) * 0.85,
    );
    reflect(glow, { at: [-0.1, -0.62], size: [0.55, 0.2] }, [0.3, 0.45]);
    reflect(shaded, { at: [-0.35, 0.45], size: [0.6, 0.4] }, [0.2, 0.8]);
    glaze(color, rimShadow, step(0.78, 1, away) * 0.9);
    reflect(white, { at: [0.3, 0.42], size: [0.15, 0.17] }, [0.6, 1]);
    reflect(pale, { at: [-0.32, -0.36], size: [0.11, 0.1] }, [0.4, 0.9]);
    reflect(glow, { at: [0.12, 0.62], size: [0.3, 0.06] }, [0.2, 0.4]);
    return [...color, 255];
  });
};

/** Все стёкла: на глазах и поднятые на лоб. */
export const glassSheet = (layout: PictureLayout, size: number): CellSheet =>
  layOut(layout, size, 4, (cell) => {
    const [place, name] = cell.split(" ") as [string, string];
    const glass = named(GLASSES, name);
    return place === "eyes" ? wornGlass(glass, size) : raisedGlass(glass, size);
  });
