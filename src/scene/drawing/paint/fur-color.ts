import type { CoatPaint } from "../../catalog/coat-paint.ts";
import { blendInto, brightest, clampShare, type Rgb, readColor } from "./colors.ts";

/**
 * Приметы точки шерсти по порядку, в котором они записаны в модели котёнка. Каждая от 0 до 1 говорит,
 * насколько точка к ней относится.
 */
const markPlaces = {
  stripe: 0,
  white: 1,
  points: 2,
  firstPatch: 3,
  secondPatch: 4,
  bare: 5,
  pied: 6,
  paleGrey: 7,
  paleOrange: 8,
  curlDark: 9,
  curlLight: 10,
  warm: 11,
} as const;
export const markCount = Object.keys(markPlaces).length;

/**
 * Приметы точки подряд, на местах из `markPlaces`. Это список, а не объект с именами, потому что точек
 * миллионы, и запись в объект занимала больше времени, чем сама покраска.
 */
export type FurMarks = number[];
type Mark = keyof typeof markPlaces;

const markAt = (marks: FurMarks, mark: Mark) => marks[markPlaces[mark]] ?? 0;

/** Кожа, нос и белая шерсть, с которыми сделана модель. */
const modelSkin = "#e58f86";
const whiteFur = "#f7f1e6";

/** Насколько резко одна примета переходит в другую. */
const edgeSharpness = 7;
const middle = 0.5;
/** Насколько граница приметы следует за светотенью шерсти, чтобы она выглядела рваной. */
const ragged = { fur: 0.35, points: 0.5, white: 0.6 };
/** Полоска не закрывает шерсть целиком, отметины чуть крупнее записанных, а тёплое полупрозрачно. */
const strength = { stripe: 0.92, points: 1.15, warm: 0.7 };
/** Тень на шерсти гуще и теплее, а свет чуть белее самой шерсти. */
const shading = { warmth: 0.12, glow: 1.1, lift: 16 };

const edgeOf = (mark: number) => clampShare((mark - middle) * edgeSharpness + middle);

/** Насколько цвет отличается от цвета кожи модели. */
const skinTint = (color: string): Rgb => {
  const model = readColor(modelSkin);
  return readColor(color).map((value, index) => value / (model[index] ?? 1)) as Rgb;
};

/** Слой краски: цвет и то, насколько он закрывает точку с этими приметами. */
type Layer = { color: Rgb; shareOf: (marks: FurMarks, tooth: number) => number };

const layer = (color: string | undefined, shareOf: Layer["shareOf"]): Layer[] =>
  color === undefined ? [] : [{ color: readColor(color), shareOf }];

/** Слои окраса от нижнего к верхнему. */
function listLayers({ patches, stripes, points, white, ...special }: CoatPaint): Layer[] {
  const { pied, paleCalico, curl } = special;
  const drawn = (mark: Mark) => (marks: FurMarks, tooth: number) =>
    edgeOf(markAt(marks, mark) + tooth);
  const ownDrawing = (mark: Mark) => (marks: FurMarks, tooth: number) =>
    edgeOf(markAt(marks, mark) + tooth * ragged.white);
  return [
    ...layer(patches[0], drawn("firstPatch")),
    ...layer(patches[1], drawn("secondPatch")),
    ...layer(stripes, (marks, tooth) => edgeOf(markAt(marks, "stripe") + tooth) * strength.stripe),
    ...layer(points, (marks, tooth) =>
      clampShare(markAt(marks, "points") * strength.points + tooth * ragged.points),
    ),
    ...layer(white > 0 ? whiteFur : undefined, (marks, tooth) =>
      edgeOf(markAt(marks, "white") + white - middle + tooth * ragged.white),
    ),
    ...layer(pied, ownDrawing("pied")),
    ...layer(paleCalico?.[0], ownDrawing("paleGrey")),
    ...layer(paleCalico?.[1], ownDrawing("paleOrange")),
    ...layer(curl?.[0], ownDrawing("curlDark")),
    ...layer(curl?.[1], ownDrawing("curlLight")),
    ...layer(curl?.[2], (marks) => markAt(marks, "warm") * strength.warm),
  ];
}

/** Накладывает на цвет светотень. Единица значит обычную яркость шерсти. */
function shade(color: Rgb, light: number) {
  for (let index = 0; index < color.length; index += 1) {
    const value = color[index] ?? 0;
    color[index] =
      light < 1
        ? value * light ** (1 + index * shading.warmth)
        : Math.min(
            brightest,
            value * (1 + (light - 1) * shading.glow) + (light - 1) * shading.lift,
          );
  }
}

/** Точка модели: приметы, светотень и её собственный цвет там, где шерсти нет. */
export type FurPoint = { marks: FurMarks; light: number; own?: Rgb };

// Requirement: scene/kitten-coats / Краска окраса
// Requirement: scene/kitten-coats / Белое в окрасе
/**
 * Говорит, какого цвета точка котёнка в этом окрасе. Точек миллионы, поэтому ответ каждый раз лежит в
 * одном и том же массиве, и следующий вызов его перепишет.
 */
export function createFurColor(paint: CoatPaint): (point: FurPoint) => Rgb {
  const fur = readColor(paint.fur);
  const layers = listLayers(paint);
  const skin = skinTint(paint.skin ?? modelSkin);
  const nose = skinTint(paint.nose ?? paint.skin ?? modelSkin);

  const color: Rgb = [0, 0, 0];
  const bareSkin: Rgb = [0, 0, 0];

  /** Цвет голой кожи: нос и подушечки бывают темнее ушей внутри. */
  function colorSkin(own: Rgb, warm: number): Rgb {
    for (let index = 0; index < own.length; index += 1) {
      const tint = skin[index] ?? 1;
      bareSkin[index] = (own[index] ?? 0) * (tint + ((nose[index] ?? 1) - tint) * warm);
    }
    return bareSkin;
  }

  return ({ marks, light, own }) => {
    blendInto(color, fur, 1);
    const tooth = (light - 1) * ragged.fur;
    for (const { color: paintColor, shareOf } of layers) {
      blendInto(color, paintColor, shareOf(marks, tooth));
    }
    shade(color, light);
    const bare = markAt(marks, "bare");
    if (own && bare > 0) blendInto(color, colorSkin(own, markAt(marks, "warm")), bare);
    return color;
  };
}
