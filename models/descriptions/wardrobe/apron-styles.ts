import { layeredNoise } from "../../build/geometry/noise.ts";
import { clamp } from "../../build/geometry/numbers.ts";
import type { Paint, Spot } from "../../build/model-description.ts";
import {
  BRASS,
  type Color,
  cloth,
  LEATHER,
  leather,
  over,
  type Palette,
  rgb,
  THREAD,
} from "../paint.ts";
import { lighten } from "./color-tones.ts";

/** Из чего сшит фартук: из кожи или из ткани. */
type ApronMaterial = { hide: Palette; fabric?: undefined } | { fabric: string };

/** Что украшает фартук и чем он отличается от других. */
export type ApronStyle = ApronMaterial & {
  /** Есть ли нагрудник. Без него фартук висит на подтяжках. */
  hasBib?: boolean;
  /** Высота, на которой кончается подол. */
  end: number;
  metal?: Palette;
  /** Карман на груди и карман на подоле. */
  hasPatch?: boolean;
  hasPouch?: boolean;
  /** Медальоны на лямках. */
  hasMedals?: boolean;
  /** Шестерёнка на подоле. */
  hasGear?: boolean;
  /** Колесо вентиля на кармане. */
  hasValve?: boolean;
  /** Широкая латунная окантовка. */
  hasTrim?: boolean;
  /** Мерные инструменты в большом кармане: такой фартук носит судья. */
  hasTools?: boolean;
};

/** Кожа другого оттенка: красный, зелёный и синий умножены каждый на своё число. */
const tinted = (red: number, green: number, blue: number): Palette => {
  const [[r, g, b], light, dark] = LEATHER;
  return [[r * red, g * green, b * blue], light, dark];
};

const Copper: Palette = [rgb("#a8552c"), rgb("#f0a070"), rgb("#3a170c")];
const RedLeather: Palette = [rgb("#6b3a26"), rgb("#b56f45"), rgb("#2c140d")];

export const APRONS: Record<string, ApronStyle> = {
  medal: { hasBib: true, end: 0.575, hasMedals: true, hide: LEATHER },
  gear: {
    hasBib: true,
    end: 0.6,
    hasPatch: true,
    hasPouch: true,
    hasGear: true,
    hide: tinted(0.93, 0.9, 0.9),
  },
  pocket: { hasBib: true, end: 0.575, hasPatch: true, hide: RedLeather },
  denim: {
    hasBib: true,
    end: 0.545,
    hasPatch: true,
    hasPouch: true,
    fabric: "#34486b",
    metal: Copper,
  },
  valve: { hasBib: true, end: 0.565, hasValve: true, hide: tinted(0.9, 0.86, 0.86) },
  trim: { hasBib: true, end: 0.575, hasTrim: true, hide: tinted(0.88, 0.82, 0.8) },
  short: { end: 0.665, hasPouch: true, fabric: "#4a5a34" },
  measure: { end: 0.665, hasPouch: true, hasTools: true, hide: tinted(1.12, 1.08, 1.02) },
};

/** Из чего сшит фартук. */
export type ApronCloth = {
  paint: (paint: Paint, spot: Spot) => void;
  /** Нитка швов. */
  seam: Color;
  /** Кайма подола: цвет и насколько она видна. */
  hem: [color: Color, share: number];
  metal: Palette;
};

/** Ткань на складках вытерта, а пятна на ней бурые. */
function paintFabric(paint: Paint, spot: Spot, fabric: Color) {
  const { x, y, z, ridge } = spot;
  cloth(paint, spot, fabric);
  over(paint, lighten(fabric, 1.7, 0.06), clamp(ridge * 1.4) * 0.6);
  const blotch = layeredNoise(x * 9, y * 9, z * 9, 3);
  over(paint, rgb("#5a3a22"), clamp(blotch * 1.6 - 0.45) * 0.5);
}

export function apronCloth(style: ApronStyle): ApronCloth {
  const { metal = BRASS } = style;
  if (style.fabric === undefined) {
    const { hide } = style;
    return {
      paint: (paint, spot) => leather(paint, spot, hide),
      seam: THREAD,
      hem: [LEATHER[1], 0.35],
      metal,
    };
  }
  const fabric = rgb(style.fabric);
  return {
    paint: (paint, spot) => paintFabric(paint, spot, fabric),
    seam: rgb("#e2ad62"),
    hem: [LEATHER[0], 0.92],
    metal,
  };
}
