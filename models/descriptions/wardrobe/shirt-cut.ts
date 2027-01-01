// Покрой рубашки: форма туловища и рукава, складки и вырез.
import { cut, smax } from "../../build/geometry/blend.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { capsule } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { crease, ELBOW, trunk } from "../gnomes/figure.ts";
import type { Figure } from "../gnomes/kinds.ts";
import { type Color, rgb } from "../paint.ts";
import type { ShirtStyle } from "./shirt-styles.ts";
import {
  KNITS,
  type Knit,
  PRINTS,
  type Print,
  plainCloth,
  sleeveHeight,
  toArmhole,
} from "./shirt-weave.ts";

const { abs, max } = Math;

/** Где рукав кончается: под локтем. */
export const cuffX = 0.508;

/** Вырезы: минус внутри выреза. */
const NECKS: Record<ShirtStyle["neck"], Shape> = {
  slit: (x, y, z) => max(abs(x) - (y - 1.225) * 0.42, 1.235 - y, -z),
  deep: (x, y, z) => (max(1.208 + abs(x) * 2, 1.208 + 3.4 * max(0, 0.03 - z)) - y) * 0.45,
  none: () => 9,
};

/** Рубашка одного вида на фигуре одного гнома. */
export type ShirtCut = {
  style: ShirtStyle;
  figure: Figure;
  /** Тело под рубашкой. */
  body: Shape;
  /** Вырез: минус внутри. */
  neck: Shape;
  folds: Shape;
  /** Туловище рубашки с верхней частью рукава и рукав ниже локтя. */
  top: Shape;
  lowerSleeve: Shape;
  color: Color;
  print: Print;
  knit?: Knit;
};

/**
 * Единица на рукаве, ноль на туловище. Глубокие складки бывают только на рукаве: сбоку от женской
 * груди они выглядят как вмятины.
 */
const onSleeve = (x: number, y: number) => step(-0.03, 0.04, toArmhole(x, y));

const folds: Shape = (x, y, z) => {
  const aside = abs(x);
  const onShoulders =
    crease(aside * 1.1 + y * 0.6, y * 1.4, z, 9) *
    mix(0.002, 0.011, onSleeve(x, y)) *
    step(0.1, 0.2, aside) *
    step(1.05, 1.15, y);
  return onShoulders + crease(y, x * 0.8, z, 8) * 0.006 * step(1.2, 1.0, y);
};

/**
 * Рукав состоит из двух жёстких кусков, а локоть это шар, общий для обоих. Поэтому согнутая рука не
 * сплющивается, как бы сильно она ни гнулась.
 */
function lowerSleeveOf({ arm }: Figure, thickness: number): Shape {
  const sleeve = capsule(ELBOW, [cuffX, sleeveHeight, -0.008], arm * 0.98 - 0.003, arm * 0.9);
  return (x, y, z) =>
    sleeve(x, y, z) - crease(x * 1.3 + z, y * 1.4, z, 9) * 0.006 - thickness * 0.6;
}

export function cutShirt(style: ShirtStyle, figure: Figure): ShirtCut {
  const body = trunk(figure);
  const neck = NECKS[style.neck];
  const knit = style.knit && KNITS[style.knit];
  const thickness = knit?.thickness ?? 0;
  // Вязка толстая, поэтому складки на ней мельче.
  const foldDepth = knit ? 0.45 : 1;
  return {
    style,
    figure,
    body,
    neck,
    folds,
    top: (x, y, z) => {
      const toBody = body(x, y, z);
      const cloth = toBody - folds(x, y, z) * foldDepth + 0.004 - thickness;
      const opened = cut(cloth, smax(neck(x, y, z), toBody - 0.03, 0.01), 0.012);
      return smax(opened, 0.91 - y, 0.01);
    },
    lowerSleeve: lowerSleeveOf(figure, thickness),
    color: rgb(style.color),
    print: style.print ? PRINTS[style.print] : plainCloth,
    ...(knit && { knit }),
  };
}
