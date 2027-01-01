import { clamp, step } from "../../build/geometry/numbers.ts";
import { cross, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Surface, Vector } from "../../build/model-description.ts";
import { socket } from "../gnomes/eye-socket.ts";
import { skull } from "./face-shape.ts";

const { cos, max, min, PI, sin, sqrt } = Math;

/** Левый глаз. */
export const eye = socket(skull, {
  x: 0.127,
  y: 0.632,
  r: 0.1,
  yaw: 0.3,
  w: 0.079,
  up: 0.066,
  low: 0.07,
  tilt: 0.007,
  out: 0.014,
});

type FlatPoint = [u: number, v: number];

const edgePointCount = 72;

/** Угол луча из середины глаза к точке края номер `index`. */
const edgeAngle = (index: number) => (index / edgePointCount) * 2 * PI;

/** Край разреза глаза: точки на лучах из его середины. */
const EDGE = Array.from({ length: edgePointCount }, (_, index): FlatPoint => {
  const angle = edgeAngle(index);
  let inside = 0;
  let outside: number = eye.r;
  for (let attempt = 0; attempt < 24; attempt++) {
    const middle = (inside + outside) / 2;
    if (eye.slit(middle * cos(angle), middle * sin(angle)) < 0) inside = middle;
    else outside = middle;
  }
  return [inside * cos(angle), inside * sin(angle)];
});

/** Точка края по номеру. Край замкнут, поэтому после последней снова идёт первая. */
const edgeAt = (index: number) => EDGE[(index + edgePointCount) % edgePointCount] as FlatPoint;

/**
 * Настоящее расстояние от точки до края разреза, внутри глаза меньше нуля. Число из `eye.slit` у
 * крутых краёв больше настоящего, поэтому кайма по нему выходит неровной.
 */
export function fromEdge(u: number, v: number): number {
  let square = 9;
  for (const [index, [fromU, fromV]] of EDGE.entries()) {
    const [toU, toV] = edgeAt(index + 1);
    const alongU = toU - fromU;
    const alongV = toV - fromV;
    const share = clamp(
      ((u - fromU) * alongU + (v - fromV) * alongV) / (alongU * alongU + alongV * alongV),
    );
    square = min(square, (u - fromU - share * alongU) ** 2 + (v - fromV - share * alongV) ** 2);
  }
  return sqrt(square) * (eye.slit(u, v) < 0 ? -1 : 1);
}

/** Точка на глазу: `u` поперёк, `v` вверх, а `height` это высота над яблоком. */
const onEye = (u: number, v: number, height: number): Vector =>
  eye.E.out(u, v, sqrt(max(0, (eye.r + height) ** 2 - u * u - v * v))) as Vector;

/** Точка в стороне от края разреза. `away` говорит, насколько она дальше наружу. */
function besideEdge(index: number, away: number): FlatPoint {
  const [u, v] = edgeAt(index);
  const [beforeU, beforeV] = edgeAt(index - 1);
  const [afterU, afterV] = edgeAt(index + 1);
  const share = away / sqrt((afterU - beforeU) ** 2 + (afterV - beforeV) ** 2);
  return [u + (afterV - beforeV) * share, v - (afterU - beforeU) * share];
}

/** Насколько веко выше глазного яблока. */
export const lidHeight = 0.0075;

/**
 * Кольца века от середины к краю: доля пути и высота над яблоком. Последнее кольцо уходит под кожу.
 */
const DOME: [share: number, height: number][] = [
  ...[0.15, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9].map((share): [number, number] => [share, lidHeight]),
  [0.955, 0.005],
  [1, -0.008],
];

/**
 * Веко. Оно вылеплено опущенным и накрывает весь разрез вместе с ободком и тёмной каймой, с
 * одинаковым запасом по всему кругу. Открывает его кость: она поворачивает веко вверх, под бровь, и
 * чуть сжимает, чтобы оно не вылезало из-под кожи. `side` это 1 у левого века и -1 у правого.
 */
export function lidSurface(side: 1 | -1): Surface {
  const count = EDGE.length / 2;
  const points: number[] = [];
  const faces: number[] = [];

  const addPoint = ([x, y, z]: Vector) => points.push(side * x, y, z);
  // У отражённого треугольника порядок вершин обратный, иначе он смотрел бы внутрь.
  const addFace = (a: number, b: number, c: number) =>
    faces.push(...(side > 0 ? [a, b, c] : [a, c, b]));

  addPoint(onEye(0, 0, lidHeight));
  for (const [share, height] of DOME) {
    for (let index = 0; index < count; index++) {
      const [u, v] = besideEdge(index * 2, 0.027);
      // Дальше края глаза точки быть не может.
      const reach = min(share, (0.97 * (eye.r + height)) / sqrt(u * u + v * v));
      addPoint(onEye(u * reach, v * reach, height));
    }
  }
  for (let index = 0; index < count; index++) {
    const next = (index + 1) % count;
    addFace(0, 1 + index, 1 + next);
    for (let ring = 0; ring < DOME.length - 1; ring++) {
      const a = 1 + ring * count + index;
      const b = 1 + ring * count + next;
      addFace(a, a + count, b + count);
      addFace(a, b + count, b);
    }
  }
  return { points: Float64Array.from(points), triangles: Int32Array.from(faces) };
}

/** Высота линии, где сходятся закрытые веки. Дуга провисает вниз. */
export const lidSeam = (u: number): number => eye.bottom(u) * 0.72 + 0.004;

/** Поперечный срез ободка: отступ от края разреза наружу и высота над яблоком. */
const RIM: [away: number, height: number][] = [
  [-0.0036, -0.002],
  [-0.0034, 0.004],
  [-0.0014, 0.0092],
  [0.0028, 0.0112],
  [0.0078, 0.0105],
  [0.0125, 0.002],
];

/** Точка ободка: номер точки края и номер точки среза. */
function rimPoint(index: number, layer: number): Vector {
  const angle = edgeAngle(index);
  const [away, height] = RIM[clamp(layer, 0, RIM.length - 1)] as [number, number];
  const widened =
    away < 0 ? away * (1 + 0.6 * step(-0.2, 1, sin(angle)) + 0.3 * step(0.4, 1, cos(angle))) : away;
  return onEye(...besideEdge(index, widened), height);
}

/** Куда смотрит ободок. */
const rimNormal = (index: number, layer: number): Vector =>
  unit(
    cross(
      subtract(rimPoint(index, layer + 1), rimPoint(index, layer - 1)),
      subtract(rimPoint(index + 1, layer), rimPoint(index - 1, layer)),
    ),
  );

/**
 * Тёмный ободок вокруг глаз: лента точно по краю разреза. Внутренний край ленты утоплен в глаз, а
 * внешний накрывает неровный край кожи и уходит под неё, поэтому между ободком и шерстью не бывает
 * щели. Сверху и у внешнего уголка лента шире.
 */
export function rims() {
  const mesh = {
    points: [] as number[],
    normals: [] as number[],
    uv: [] as number[],
    triangles: [] as number[],
  };
  const layers = RIM.length;

  function addPoints(side: number) {
    for (let index = 0; index < edgePointCount; index++) {
      for (let layer = 0; layer < layers; layer++) {
        const [x, y, z] = rimPoint(index, layer);
        const [nx, ny, nz] = rimNormal(index, layer);
        mesh.points.push(side * x, y, z);
        mesh.normals.push(side * nx, ny, nz);
        mesh.uv.push(0.5, 0.5);
      }
    }
  }

  function addFaces(side: number, first: number) {
    for (let index = 0; index < edgePointCount; index++) {
      for (let layer = 0; layer < layers - 1; layer++) {
        const a = first + index * layers + layer;
        const b = a + 1;
        const c = first + ((index + 1) % edgePointCount) * layers + layer;
        const d = c + 1;
        mesh.triangles.push(...(side > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
      }
    }
  }

  for (const side of [1, -1]) {
    const first = mesh.points.length / 3;
    addPoints(side);
    addFaces(side, first);
  }
  return mesh;
}
