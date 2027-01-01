import { Frame, inFrame } from "../../build/geometry/frame.ts";
import { clamp, step } from "../../build/geometry/numbers.ts";
import { gear, tube } from "../../build/geometry/solids.ts";
import { add, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Piece, Shape, Vector } from "../../build/model-description.ts";
import { KNOTS, type Knot } from "../gnomes/knots.ts";
import { brass, DARK_LEATHER, leather, over, put, rgb } from "../paint.ts";

// Чем держатся причёски: кожаные резинки с латунными кольцами, кольца на косах и карандаш, которым
// заколот пучок.

const { atan2, cos, floor, max, min, PI, sqrt } = Math;

/** Имя части и набора, в который входит резинка причёски. */
const belongsTo = (hairdo: string) => ({ node: `Tie-${hairdo}`, set: `tie-${hairdo}` });

/** Коробка со сторонами `half * 2` вокруг точки. */
const boxAround = (at: Vector, half: number) => ({
  min: at.map((value) => value - half) as Vector,
  max: at.map((value) => value + half) as Vector,
});

type TiePlace = Pick<Knot, "at" | "axis" | "size">;

const leatherStrip = tube([0, 0, 0], 0.073, [0.011, 0.026], 0.006);
const lowerRing = tube([0, 0, -0.026], 0.079, [0.011, 0.008], 0.004);
const upperRing = tube([0, 0, 0.026], 0.077, [0.011, 0.008], 0.004);
const bothRings: Shape = (x, y, z) => min(lowerRing(x, y, z), upperRing(x, y, z));

/**
 * Кожаная полоска между двумя латунными кольцами. `size` говорит, во сколько раз она меньше обычной, а
 * `decoration` это украшение на ней.
 */
function band(
  name: string,
  hairdo: string,
  { at, axis, size }: TiePlace,
  decoration?: Shape,
): Piece {
  const tie = new Frame(at, axis, [0, 0, 1]);
  const placed = (shape: Shape) =>
    inFrame(tie, (x, y, z) => size * shape(x / size, y / size, z / size));
  const rings = placed(bothRings);
  const strip = placed(leatherStrip);
  const plain: Shape = (x, y, z) => min(strip(x, y, z), rings(x, y, z));
  return {
    name,
    ...belongsTo(hairdo),
    shape: decoration ? (x, y, z) => min(plain(x, y, z), decoration(x, y, z)) : plain,
    ...boxAround(at, 0.14 * (decoration ? 1 : size)),
    step: 0.0048 * size,
    triangleCount: 1275,
    detail: 1.3,
    bendLimit: 0.6,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      const toStrip = strip(x, y, z);
      const isLeather = toStrip < rings(x, y, z) - 0.001 && toStrip < 0.004;
      if (isLeather) leather(paint, spot, DARK_LEATHER);
      else brass(paint, spot);
    },
  };
}

/** Шестерёнка на боку резинки. */
function cogOn({ at, axis }: TiePlace): Shape {
  const tie = new Frame(at, axis, [0, 0, 1]);
  const wheel = gear(0.042, 0.008);
  const place = new Frame(tie.out(0.052, 0.052, 0.004), unit([0.5, 0.5, 0.7]), axis);
  return inFrame(place, (x, y, z) => wheel(x, y, z - 0.03));
}

const pencilRadius = 0.0135;
/** Половина длины карандаша без ластика, длина заточенного конца и ластика. */
const pencilHalf = 0.21;
const pointLength = 0.05;
const rubberLength = 0.03;
/** Длина видимого грифеля. */
const leadLength = 0.014;

/** Расстояние от середины карандаша до его грани: в разрезе он шестиугольный. */
function toFacet(x: number, y: number): number {
  const facet = PI / 3;
  const angle = atan2(y, x);
  return sqrt(x * x + y * y) * cos(angle - facet * floor(angle / facet + 0.5));
}

/** Цвет карандаша вдоль его длины: ластик, грифель, дерево и жёлтая краска. */
function pencilColor(along: number): string {
  if (along > pencilHalf) return "#c96a5c";
  if (along < -pencilHalf + leadLength) return "#2b2930";
  if (along < -pencilHalf + pointLength) return "#e2b98a";
  return "#e0a22a";
}

/**
 * Карандаш: гранёный, жёлтый, с латунным наконечником и ластиком. Он проткнул пучок наискосок.
 */
function pencil(): Piece {
  const { at, axis } = KNOTS.bun;
  const place = new Frame(add(at, scale(axis, 0.05)), unit([0.86, 0.36, 0.1]), [0, 0, 1]);
  return {
    name: "карандаш",
    ...belongsTo("bun"),
    keep: true,
    shape: inFrame(place, (x, y, z) => {
      const isSharpened = z < -pencilHalf + pointLength;
      const radius = isSharpened
        ? pencilRadius * clamp((z + pencilHalf) / pointLength, 0, 1)
        : pencilRadius;
      return max((toFacet(x, y) - radius) * 0.8, -z - pencilHalf, z - pencilHalf - rubberLength);
    }),
    min: [-0.26, 1.92, -0.42],
    max: [0.26, 2.3, -0.16],
    step: 0.0045,
    triangleCount: 620,
    detail: 1.5,
    bendLimit: 0.6,
    probe: 0.0008,
    paintSpot: (spot, paint) => {
      const { Z: along } = place.at(spot.x, spot.y, spot.z);
      const isFerrule = along > pencilHalf - 0.03 && along < pencilHalf + 0.004;
      if (isFerrule) {
        brass(paint, spot);
        return;
      }
      paint.metal = 0;
      paint.rough = 0.5;
      put(paint, rgb(pencilColor(along)));
      over(paint, rgb("#8a5a12"), step(-0.1, -0.5, spot.ridge) * 0.4);
    },
  };
}

/** Все резинки. Кольцо на косе одно, а второе получается отражением. */
export function ties(): Piece[] {
  const { high, low, topknot, braids } = KNOTS;
  const { line, tie } = braids;
  const onBraid: TiePlace = {
    at: line(tie - 0.01),
    axis: unit(subtract(line(tie + 0.03), line(tie - 0.05))),
    size: 0.46,
  };
  return [
    band("резинка хвоста", "high", high, cogOn(high)),
    band("резинка низкого хвоста", "low", low),
    { ...band("кольцо косы", "braids", onBraid), mirror: true },
    band("резинка хвостика", "topknot", topknot),
    pencil(),
  ];
}
