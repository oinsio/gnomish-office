import { cut } from "../build/geometry/blend.ts";
import { layeredNoise } from "../build/geometry/noise.ts";
import { clamp, step } from "../build/geometry/numbers.ts";
import { box, ring } from "../build/geometry/solids.ts";
import type { Paint, Piece, Shape, Spot } from "../build/model-description.ts";

const { abs, floor, min, sin } = Math;

/** Как покрасить точку куска. */
export type PaintSpot = Piece["paintSpot"];

export type Color = [red: number, green: number, blue: number];
/** Краска материала: основной цвет, свет и тень. */
export type Palette = [base: Color, light: Color, dark: Color];

/** Цвет из записи вроде `#a36c42`. */
export const rgb = (code: string): Color =>
  [1, 3, 5].map((at) => Number.parseInt(code.slice(at, at + 2), 16) / 255) as Color;

const palette = (base: string, light: string, dark: string): Palette => [
  rgb(base),
  rgb(light),
  rgb(dark),
];

export const LEATHER = palette("#573829", "#a36c42", "#281713");
export const DARK_LEATHER = palette("#432a22", "#86583b", "#1f120f");
export const GLOVE_LEATHER = palette("#5a3b2d", "#a06f50", "#2a1916");
export const BRASS = palette("#ad6b1e", "#f6b953", "#3e2009");
const STEEL = palette("#8d929c", "#dfe5ee", "#41444e");
/** Нитка, которой прошиты кожа и ткань. */
export const THREAD = rgb("#c08a4e");

/** Закрашивает точку целиком. */
export function put(paint: Paint, [red, green, blue]: Color) {
  paint.r = red;
  paint.g = green;
  paint.b = blue;
}

/** Кладёт краску поверх прежней. `share` говорит, насколько она плотная. */
export function over(paint: Paint, [red, green, blue]: Color, share: number) {
  paint.r += (red - paint.r) * share;
  paint.g += (green - paint.g) * share;
  paint.b += (blue - paint.b) * share;
}

/** Разводы на материале. Чем больше `density`, тем они мельче. */
const blotches = (x: number, y: number, z: number, density: number): number =>
  layeredNoise(
    (x * 0.8 + y * 0.5 - z * 0.33) * density,
    (y * 0.83 - x * 0.45 + z * 0.33) * density,
    (z * 0.88 + x * 0.4 - y * 0.25) * density,
    3,
  ) * 1.35;

/** Кожа: на гребнях вытерта, в углублениях темнее. */
export function leather(paint: Paint, spot: Spot, [base, light, dark] = LEATHER) {
  const { x, y, z, ridge, wideRidge } = spot;
  put(paint, base);
  const broad = blotches(x, y, z, 8);
  const fine = blotches(x + 4, y, z, 38);
  over(paint, dark, clamp(0.18 - broad * 0.9) * 0.62);
  over(paint, light, clamp(broad * 1.1 - 0.12) * 0.42);
  over(paint, light, clamp(fine * 1.5 - 0.5) * 0.55);
  over(paint, dark, clamp(-fine * 1.5 - 0.5) * 0.45);
  over(paint, dark, clamp(-ridge * 1.5) * 0.7);
  over(paint, light, clamp(ridge * 1.5 - 0.1) * 0.75);
  over(paint, light, clamp(wideRidge * 0.9) * 0.22);
  paint.rough = 0.56 - clamp(ridge) * 0.15 + broad * 0.12;
  paint.metal = 0;
}

/** Латунь: в углублениях потемнела, на гребнях отполирована. */
export function brass(paint: Paint, spot: Spot, [base, light, dark] = BRASS) {
  const { x, y, z, ridge } = spot;
  put(paint, base);
  const broad = blotches(x + 3, y, z, 11);
  const fine = blotches(x, y + 9, z, 34);
  over(paint, dark, step(0.02, -0.34, broad) * 0.72);
  over(paint, dark, step(0.3, 0.48, fine) * 0.6);
  over(paint, light, clamp(broad * 1.2) * 0.4);
  over(paint, dark, clamp(-ridge * 1.6) * 0.8);
  over(paint, light, clamp(ridge * 1.7 - 0.12) * 0.95);
  paint.metal = 0.72;
  paint.rough = 0.34 + clamp(-broad) * 0.35 - clamp(ridge) * 0.1;
}

/** Красит латунью кусок целиком. */
export const paintBrass: PaintSpot = (spot, paint) => brass(paint, spot);

export function steel(paint: Paint, spot: Spot) {
  brass(paint, spot, STEEL);
  paint.metal = 0.7;
  paint.rough = 0.34;
}

/** Ткань одного цвета. Свет и тень к нему подбирает сама. */
export function cloth(paint: Paint, { x, y, z, ridge, wideRidge }: Spot, color: Color) {
  put(paint, color);
  const broad = blotches(x, y, z, 3.2);
  const [red, green, blue] = color;
  const dark: Color = [red * 0.6, green * 0.54, blue * 0.5];
  const light = color.map((value) => min(1, value * 1.18 + 0.05)) as Color;
  over(paint, dark, clamp(-wideRidge * 1.1) * 0.75);
  over(paint, dark, clamp(-ridge * 0.9) * 0.35);
  over(paint, light, clamp(wideRidge * 1.1) * 0.75);
  over(paint, broad < 0 ? dark : light, abs(broad) * 0.12);
  const weave = sin(x * 620 + z * 300) * sin(y * 640);
  over(paint, dark, clamp(weave) * 0.05);
  paint.rough = 0.92;
}

/** Есть ли в точке стежок: `toEdge` это расстояние до края, `along` это длина вдоль него. */
export function stitch(toEdge: number, along: number): number {
  const onLine = 1 - step(0.0011, 0.0025, abs(toEdge + 0.0165));
  const count = along * 42;
  return onLine * step(0.16, 0.26, 0.5 - abs(count - floor(count) - 0.5));
}

/** Прямоугольная пряжка с язычком. Размеры это половины ширины, высоты и толщины. */
export function buckle(width: number, height: number, thickness = 0.009): Shape {
  const plate = box([0, 0, 0.008], [width, height, thickness], 0.004);
  const hole = box([0, 0, 0.012], [width - 0.0125, height - 0.0125, 0.03], 0.002);
  const tongue = box([width * 0.25, 0, 0.014], [width * 0.75, 0.0052, 0.005], 0.002);
  return (x, y, z) => min(cut(plate(x, y, z), hole(x, y, z), 0.003), tongue(x, y, z));
}

/** Круглая пряжка с язычком. */
export function roundBuckle(radius: number): Shape {
  const rim = ring([0, 0, 0.008], radius, 0.0085);
  const tongue = box([radius * 0.2, 0, 0.012], [radius * 0.9, 0.005, 0.005], 0.002);
  return (x, y, z) => min(rim(x, y, z), tongue(x, y, z));
}
