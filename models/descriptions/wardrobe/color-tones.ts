import { type Color, LEATHER, type Palette } from "../paint.ts";

/** Умножает цвет. Число меньше единицы делает его темнее. */
export const darken = (color: Color, by: number): Color =>
  color.map((value) => value * by) as Color;

/** Делает цвет светлее: умножает и добавляет белого. */
export const lighten = (color: Color, by: number, white = 0): Color =>
  color.map((value) => Math.min(1, value * by + white)) as Color;

/** Та же кожа, но темнее. Свет и тень на ней прежние. */
export const darkenLeather = (by: number): Palette => [
  darken(LEATHER[0], by),
  LEATHER[1],
  LEATHER[2],
];
