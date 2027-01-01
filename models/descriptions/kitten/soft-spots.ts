import { layeredNoise } from "../../build/geometry/noise.ts";
import { clamp } from "../../build/geometry/numbers.ts";

const { sqrt } = Math;

/**
 * Плавный край пятна: 1 внутри, 0 снаружи и 0.5 на границе. `depth` это глубина точки в пятне, а
 * `blur` ширина перехода.
 */
export const softly = (depth: number, blur: number): number => clamp(0.5 + (depth / blur) * 0.5);

/** Насколько точка глубоко в овале: 1 в его середине, 0 на краю. */
export const inOval = (x: number, y: number, [halfX, halfY]: readonly [number, number]): number =>
  1 - sqrt((x / halfX) ** 2 + (y / halfY) ** 2);

/** Пятна шерсти, разбросанные без порядка. */
export const scatteredBlobs = (
  [x, y, z]: readonly [number, number, number],
  seed: number,
  density: number,
): number => layeredNoise(x * density + seed, y * density + seed * 0.7, z * density - seed, 2);
