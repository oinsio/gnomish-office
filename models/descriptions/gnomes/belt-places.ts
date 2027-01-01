import { Frame, landOn } from "../../build/geometry/frame.ts";
import { belt, flare } from "./figure.ts";
import type { Figure } from "./kinds.ts";

const { cos, max, min, sin } = Math;

/**
 * Место на ремне или на юбке фартука: в какую сторону от середины живота (вправо со знаком минус), на
 * какой высоте и насколько дальше от тела.
 */
export type PlaceOnBelt = (angle: number, y: number, away?: number) => Frame;

export function beltPlaces(figure: Figure): PlaceOnBelt {
  const around = belt(figure);
  const skirt = flare(figure);
  const outer = (x: number, y: number, z: number) =>
    min(around(x, y, z), max(skirt(x, y, z) - 0.01, y - 0.9));
  return (angle, y, away = 0) => {
    const [aside, ahead] = [sin(angle), cos(angle)];
    const { origin } = landOn(outer, [aside * 0.9, y, ahead * 0.9], [-aside, 0, -ahead]);
    return new Frame([origin[0] + aside * away, y, origin[2] + ahead * away], [aside, 0, ahead]);
  };
}
