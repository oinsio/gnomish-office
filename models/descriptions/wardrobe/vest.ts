// Жилет с латунными пуговицами и цепочкой от часов.
import { inFrame, landOn } from "../../build/geometry/frame.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { ellipsoid, ring, strip } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { brass, cloth, over, rgb, stitch } from "../paint.ts";
import { darken } from "./color-tones.ts";
import { join } from "./repeated-shapes.ts";
import type { ShirtCut } from "./shirt-cut.ts";
import type { ShirtPiece } from "./shirt-piece.ts";
import { fraction, line, stripe, toArmhole } from "./shirt-weave.ts";

const { abs, atan2, max, PI, sin, sqrt } = Math;

/** Линия, на которой полы сходятся. */
const middleX = 0.002;
/** Выше этого места жилет расходится треугольным вырезом. */
const openingY = 1.13;

const toOpening = (x: number, y: number) => (abs(x) - (y - 1.12) * 0.56) * 0.87;

/** Расстояние до края жилета: проймы, плечи, низ, вырез спереди и шея. */
const toEdge: Shape = (x, y, z) => {
  const sides = max(toArmhole(x, y) + 0.034, y - 1.335, 0.905 - y);
  const toNeck = 0.098 - sqrt(x * x + (z + 0.02) ** 2);
  return max(sides, z > 0 ? -toOpening(x, y) : -9, toNeck);
};

/** Прорезной карман: минус внутри. */
const toWelt = (x: number, y: number) =>
  max(abs(abs(x) - 0.115) - 0.034, abs(y - 1.035 - (abs(x) - 0.115) * 0.18) - 0.0075);

/** Ткань в ёлочку: насколько она здесь темнее. */
function herringbone(x: number, y: number, z: number): number {
  const across = atan2(x, z * 1.2) * 0.235;
  const way = fraction(across / 0.034) > 0.5 ? 1 : -1;
  return stripe(fraction(across / 0.017 + (way * y) / 0.017), [0.1, 0.45], 0.08);
}

function vestShape({ body, folds }: ShirtCut): Shape {
  const band = strip(0.0045, 0.0065, 0.004);
  return (x, y, z) => band(body(x, y, z) - folds(x, y, z) * 0.8, toEdge(x, y, z));
}

const reliefOf =
  (shape: Shape): Shape =>
  (x, y, z) => {
    const distance = shape(x, y, z);
    if (z <= 0) return distance;
    const welt = 0.0028 * step(0.001, -0.002, toWelt(x, y));
    const middle = y < openingY ? 0.004 * line(x - middleX, 0.0025) : 0;
    return distance - welt + middle - 0.0008 * sin((abs(x) + y) * 420);
  };

function clothPiece(shape: Shape, [frontCode, backCode]: [string, string]): ShirtPiece {
  const [front, back] = [rgb(frontCode), rgb(backCode)];
  return {
    name: "жилет",
    keep: true,
    shape,
    relief: reliefOf(shape),
    min: [-0.32, 0.86, -0.32],
    max: [0.32, 1.4, 0.34],
    step: 0.0078,
    triangleCount: 1656,
    detail: 1.1,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      const isFront = z > 0 || y > 1.315;
      cloth(paint, spot, isFront ? front : back);
      if (isFront) over(paint, darken(front, 0.55), herringbone(x, y, z) * 0.45);
      const edge = toEdge(x, y, z);
      over(paint, rgb("#c9964e"), stitch(edge + 0.002, x + y + z) * 0.8);
      over(paint, darken(front, 0.45), step(-0.007, -0.003, edge) * 0.6);
      if (z > 0 && y < openingY) {
        over(paint, darken(front, 0.3), line(x - middleX, 0.0022) * 0.9);
      }
      if (isFront) over(paint, darken(front, 0.4), line(toWelt(x, y), 0.002) * 0.8);
    },
  };
}

const button = join([
  ellipsoid([0, 0, 0.002], [0.0115, 0.0115, 0.007]),
  ring([0, 0, 0.004], 0.0105, 0.0028),
]);

/** Звенья цепочки через одно повёрнуты боком, поэтому кажутся уже. */
const wideLink = ellipsoid([0, 0, 0.004], [0.0068, 0.0046, 0.0044]);
const narrowLink = ellipsoid([0, 0, 0.004], [0.0048, 0.0046, 0.0044]);

/** Три пуговицы и цепочка, которая провисает от средней к карману. */
function brassPiece(shape: Shape): ShirtPiece {
  const placed = (x: number, y: number, detail: Shape) =>
    inFrame(landOn(shape, [x, y, 0.8], [0, 0, -1]), detail);
  const buttons = [1.098, 1.045, 0.992].map((y) => placed(0.017, y, button));
  const links = Array.from({ length: 17 }, (_, index) => {
    const share = index / 16;
    const y = mix(1.045, 1.037, share) - 0.034 * sin(PI * share);
    return placed(mix(0.022, 0.112, share), y, index % 2 ? wideLink : narrowLink);
  });
  return {
    name: "пуговицы жилета",
    keep: true,
    shape: join([...buttons, ...links]),
    min: [-0.02, 0.95, 0.1],
    max: [0.15, 1.13, 0.36],
    step: 0.0036,
    triangleCount: 720,
    detail: 1.2,
    probe: 0.0008,
    paintSpot: (spot, paint) => brass(paint, spot),
  };
}

export function vestPieces(shirt: ShirtCut): ShirtPiece[] {
  const { vest } = shirt.style;
  if (!vest) return [];
  const shape = vestShape(shirt);
  return [clothPiece(shape, vest), brassPiece(shape)];
}
