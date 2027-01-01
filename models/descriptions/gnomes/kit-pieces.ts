import { box, sphere } from "../../build/geometry/solids.ts";
import type { Piece, Vector } from "../../build/model-description.ts";
import { brass, LEATHER, leather, type Palette, rgb, steel } from "../paint.ts";
import { nearest } from "./nearest.ts";

const paintBrass: Piece["paintSpot"] = (spot, paint) => brass(paint, spot);
export const paintSteel: Piece["paintSpot"] = (spot, paint) => steel(paint, spot);

/** Кожа такого же износа, как обычная, но своего основного цвета. */
export function paintHide(color: string): Piece["paintSpot"] {
  const palette: Palette = [rgb(color), LEATHER[1], LEATHER[2]];
  return (spot, paint) => leather(paint, spot, palette);
}

const onBelt = { node: "Body", keep: true };

// То, что висит на ремне, складывается в одни и те же четыре куска. По их именам решают, какая кость
// их ведёт.
export const BUCKLES = {
  ...onBelt,
  name: "пряжки ремня",
  step: 0.0052,
  detail: 1.35,
  probe: 0.0008,
  paintSpot: paintBrass,
};
export const BAGS = { ...onBelt, name: "сумки", step: 0.006, detail: 1 };
export const BUTTONS = { ...onBelt, name: "кнопки сумок", paintSpot: paintBrass };
export const TOOLS = { ...onBelt, name: "инструменты" };

/** Коробка вокруг всего ремня. */
export const AROUND_BELT: { min: Vector; max: Vector } = {
  min: [-0.5, 0.6, -0.4],
  max: [0.5, 1.08, 0.48],
};

/** Пластина на ремне, в середине которой сидит заклёпка. */
export const plate = (width: number) =>
  nearest(box([0, 0, 0.006], [width, 0.049, 0.0085], 0.005), sphere([0, 0, 0.014], width * 0.42));
