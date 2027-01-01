import { add, cross, scale, subtract } from "../geometry/vectors.ts";
import type { Chart, Vector } from "../model-description.ts";
import type { PieceShape } from "./sheet-jobs.ts";

type Flat = [number, number];
type Three<T> = [T, T, T];

/** Доли вершин треугольника в точке. Вместе они дают единицу. */
type Shares = Three<number>;

/** Такой маленький треугольник на картинке не виден. */
const tooSmall = 1e-9;
/** На столько точек закрашиваем за край, чтобы у шва не осталось пустоты. */
const marginPixels = 1.2;
/** Насколько дальше края искать точки. */
const searchMargin = 1.5;

const mixVectors = ([a, b, c]: Three<Vector>, [p, q, r]: Shares): Vector => [
  a[0] * p + b[0] * q + c[0] * r,
  a[1] * p + b[1] * q + c[1] * r,
  a[2] * p + b[2] * q + c[2] * r,
];

/** Место каждой вершины лоскута на общей картинке. */
export const placeVertices = ({ verts, uv, x, y, scale }: Chart): Map<number, Flat> =>
  new Map(
    verts.map((vertex, index) => {
      const [u, v] = uv[index] as Flat;
      return [vertex, [x + u * scale, y + v * scale]];
    }),
  );

/**
 * Треугольник сетки и его место на общей картинке. Отдаёт `undefined`, если на картинке он слишком
 * мал.
 */
export function flattenTriangle(
  { surface, normals }: PieceShape,
  places: ReadonlyMap<number, Flat>,
  face: number,
) {
  const vertices = [0, 1, 2].map((corner) => surface.triangles[face * 3 + corner]) as Three<number>;
  const vectorsFrom = (list: Float64Array) =>
    vertices.map((v) => [list[v * 3], list[v * 3 + 1], list[v * 3 + 2]]) as Three<Vector>;
  const corners = vertices.map((vertex) => places.get(vertex)) as Three<Flat>;
  const [origin, second, third] = corners;
  const toSecond: Flat = [second[0] - origin[0], second[1] - origin[1]];
  const toThird: Flat = [third[0] - origin[0], third[1] - origin[1]];
  const area = toSecond[0] * toThird[1] - toSecond[1] * toThird[0];
  if (Math.abs(area) < tooSmall) return undefined;

  const points = vectorsFrom(surface.points);
  const directions = vectorsFrom(normals);
  const edgeToSecond: Vector = subtract(points[1], points[0]);
  const edgeToThird: Vector = subtract(points[2], points[0]);
  const longestSide = Math.max(
    Math.hypot(...toSecond),
    Math.hypot(...toThird),
    Math.hypot(toThird[0] - toSecond[0], toThird[1] - toSecond[1]),
  );

  function sharesAt(x: number, y: number): Shares {
    const u = x + 0.5 - origin[0];
    const w = y + 0.5 - origin[1];
    const b = (u * toThird[1] - w * toThird[0]) / area;
    const c = (w * toSecond[0] - u * toSecond[1]) / area;
    return [1 - b - c, b, c];
  }

  /** Куда на поверхности идут оси картинки. */
  function directionsFor(normal: Vector) {
    const q1 = cross(edgeToThird, normal);
    const q0 = cross(normal, edgeToSecond);
    return {
      across: add(scale(q1, toSecond[0]), scale(q0, toThird[0])) as Vector,
      along: add(scale(q1, toSecond[1]), scale(q0, toThird[1])) as Vector,
    };
  }

  return {
    corners,
    /** Насколько доля вершины может уйти за край. */
    margin: (marginPixels * longestSide) / Math.abs(area),
    sharesAt,
    pointAt: (shares: Shares) => mixVectors(points, shares),
    normalAt: (shares: Shares) => mixVectors(directions, shares),
    directionsFor,
  };
}

export type FlatTriangle = NonNullable<ReturnType<typeof flattenTriangle>>;

/** Обходит точки картинки, которые занимает треугольник вместе с узкой полосой за его краем. */
export function forEachPixel(
  { corners, margin, sharesAt }: FlatTriangle,
  size: number,
  visit: (at: number, shares: Shares, isInside: boolean) => void,
) {
  const rangeOf = (axis: 0 | 1) => {
    const values = corners.map((corner) => corner[axis]);
    return {
      from: Math.max(0, Math.floor(Math.min(...values) - searchMargin)),
      to: Math.min(size - 1, Math.ceil(Math.max(...values) + searchMargin)),
    };
  };
  const columns = rangeOf(0);
  const rows = rangeOf(1);
  for (let y = rows.from; y <= rows.to; y++) {
    for (let x = columns.from; x <= columns.to; x++) {
      const shares = sharesAt(x, y);
      const lowest = Math.min(...shares);
      if (lowest >= -margin) visit(y * size + x, shares, lowest >= 0);
    }
  }
}
