import type { Frame } from "../../build/geometry/frame.ts";
import { capsule } from "../../build/geometry/solids.ts";
import { add, scale } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import type { EyeMeasures, EyeOpening } from "./eye-opening.ts";
import { nearest } from "./nearest.ts";

const { cos, max, min, PI, sin, sqrt } = Math;

/** Чёрточка, которая сужается или расширяется к концу. */
type Stroke = { from: Vector; to: Vector; radius: number; endRadius: number };

/** Тело из чёрточек и коробка, в которой оно лежит. */
export type Strokes = { shape: Shape; min: Vector; max: Vector };

/** Отдельная ресница: место на краю века от 0 до 1, длина и наклон наружу. */
type Lash = [place: number, length: number, lean: number];

const upperLashes: Lash[] = [
  [0.6, 0.018, 0.3],
  [0.71, 0.026, 0.5],
  [0.81, 0.034, 0.7],
  [0.9, 0.04, 0.9],
  [0.97, 0.036, 1.15],
];
const lowerLashes: [place: number, length: number][] = [
  [0.72, 0.012],
  [0.86, 0.014],
];
const shutLashes: Lash[] = [
  [0.4, 0.014, -0.05],
  [0.53, 0.02, 0.15],
  [0.66, 0.027, 0.4],
  [0.78, 0.033, 0.65],
  [0.89, 0.037, 0.95],
  [0.98, 0.036, 1.25],
];

/** На сколько чёрточек поделён край века. */
const lineSteps = 11;

const byAxis = (value: (axis: 0 | 1 | 2) => number): Vector => [value(0), value(1), value(2)];

function bodyOf(strokes: Stroke[]): Strokes {
  const ends = strokes.flatMap(({ from, to }) => [from, to]);
  return {
    shape: nearest(
      ...strokes.map(({ from, to, radius, endRadius }) => capsule(from, to, radius, endRadius)),
    ),
    min: byAxis((axis) => min(...ends.map((end) => end[axis] - 0.014))),
    max: byAxis((axis) => max(...ends.map((end) => end[axis] + 0.014))),
  };
}

/** Тёмная линия вдоль века: её точки и толщина в каждой из них. */
function lineAlong(pointAt: (step: number) => Vector, radiusAt: (step: number) => number) {
  const knots = Array.from({ length: lineSteps + 1 }, (_, index) => ({
    at: pointAt(index),
    radius: radiusAt(index),
  }));
  return knots.slice(1).map((knot, index): Stroke => {
    const before = knots[index] as typeof knot;
    return { from: before.at, to: knot.at, radius: before.radius, endRadius: knot.radius };
  });
}

/** Точка над глазным яблоком на высоте `height`. */
const aboveBall = (frame: Frame, r: number) => (u: number, v: number, height: number) =>
  frame.out(u, v, sqrt(max(0, (r + height) ** 2 - u * u - v * v)));

/** Ресницы открытого глаза. */
export function lashLine(
  frame: Frame,
  { w, r, tilt, lashes: long }: EyeMeasures,
  opening: EyeOpening,
) {
  const onBall = aboveBall(frame, r);
  const placeOf = (share: number) => -w + 2 * w * share;
  const strokes = lineAlong(
    (index) => {
      const u = -w * 0.86 + (w * 1.84 * index) / lineSteps;
      return onBall(u, opening.top(u), 0.013);
    },
    (index) =>
      long
        ? 0.0024 + 0.0062 * long * (index / lineSteps) ** 0.9
        : 0.0022 + 0.0022 * sin((PI * index) / lineSteps),
  );
  if (!long) return bodyOf(strokes);

  if (long === 1) {
    const { to: from, endRadius: radius } = strokes.at(-1) as Stroke;
    const height = sqrt(max(0, (r + 0.008) ** 2 - (w * 1.3) ** 2));
    strokes.push({ from, to: frame.out(w * 1.34, tilt + 0.03, height), radius, endRadius: 0.0012 });
  }
  for (const [place, length, lean] of upperLashes) {
    const u = placeOf(place);
    const from = onBall(u, opening.top(u), 0.014);
    const way = frame.direct(length * sin(lean), length * cos(lean), length * 0.4);
    strokes.push({ from, to: add(from, scale(way, long)), radius: 0.0056, endRadius: 0.0007 });
  }
  for (const [place, length] of lowerLashes) {
    const u = placeOf(place);
    const from = onBall(u, opening.bottom(u), 0.011);
    const way = frame.direct(length * 0.6, -length * 0.8, length * 0.35);
    strokes.push({ from, to: add(from, scale(way, long)), radius: 0.0022, endRadius: 0.0007 });
  }
  return bodyOf(strokes);
}

/** Ресницы закрытого глаза: они лежат на линии, где сходятся веки, и смотрят вниз. */
export function shutLashLine(
  frame: Frame,
  { w, r, lashes: long }: EyeMeasures,
  opening: EyeOpening,
) {
  const onBall = aboveBall(frame, r);
  const strokes = lineAlong(
    (index) => {
      const u = -w * 0.95 + (w * 1.9 * index) / lineSteps;
      return onBall(u, opening.seam(u), 0.0125);
    },
    (index) =>
      long
        ? 0.0026 + 0.0042 * (index / lineSteps) ** 0.9
        : 0.002 + 0.0022 * sin((PI * index) / lineSteps),
  );
  if (!long) return bodyOf(strokes);

  for (const [place, length, lean] of shutLashes) {
    const u = -w + 2 * w * place;
    const from = onBall(u, opening.seam(u), 0.014);
    const way = frame.direct(length * sin(lean), -length * cos(lean), length * 0.45);
    strokes.push({ from, to: add(from, scale(way, long)), radius: 0.0052, endRadius: 0.0007 });
  }
  return bodyOf(strokes);
}
