import type { Shape, Vector } from "../model-description.ts";
import { clamp } from "./numbers.ts";

const { abs, atan2, cos, floor, max, min, PI, sin, sqrt } = Math;

/** Меньше этого расстояние до середины считаем нулевым, иначе пришлось бы делить на ноль. */
const almostMiddle = 1e-6;

/** Расстояние до прямого угла, у которого скруглено ребро. */
function toRoundedCorner(a: number, b: number, rounding: number): number {
  const outsideA = max(a, 0);
  const outsideB = max(b, 0);
  return sqrt(outsideA * outsideA + outsideB * outsideB) + min(max(a, b), 0) - rounding;
}

export const sphere =
  ([cx, cy, cz]: Vector, radius: number): Shape =>
  (px, py, pz) => {
    const x = px - cx;
    const y = py - cy;
    const z = pz - cz;
    return sqrt(x * x + y * y + z * z) - radius;
  };

/** Вытянутый шар: `a`, `b` и `c` его половины по каждой оси. */
export const ellipsoid =
  ([cx, cy, cz]: Vector, [a, b, c]: Vector): Shape =>
  (px, py, pz) => {
    let x = (px - cx) / a;
    let y = (py - cy) / b;
    let z = (pz - cz) / c;
    const distance = sqrt(x * x + y * y + z * z);
    x /= a;
    y /= b;
    z /= c;
    const slope = sqrt(x * x + y * y + z * z);
    return slope < almostMiddle ? -min(a, b, c) : (distance * (distance - 1)) / slope;
  };

/** Палочка с круглыми концами. Радиус на втором конце может быть другим. */
export function capsule(
  [ax, ay, az]: Vector,
  [bx, by, bz]: Vector,
  radius: number,
  endRadius = radius,
): Shape {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const square = ux * ux + uy * uy + uz * uz;
  return (x, y, z) => {
    const px = x - ax;
    const py = y - ay;
    const pz = z - az;
    const share = clamp((px * ux + py * uy + pz * uz) / square);
    const dx = px - ux * share;
    const dy = py - uy * share;
    const dz = pz - uz * share;
    return sqrt(dx * dx + dy * dy + dz * dz) - (radius + (endRadius - radius) * share);
  };
}

/** Коробка со скруглёнными рёбрами. `half` это половины её сторон. */
export const box =
  ([cx, cy, cz]: Vector, [hx, hy, hz]: Vector, rounding = 0.005): Shape =>
  (px, py, pz) => {
    const x = abs(px - cx) - hx + rounding;
    const y = abs(py - cy) - hy + rounding;
    const z = abs(pz - cz) - hz + rounding;
    const a = max(x, 0);
    const b = max(y, 0);
    const c = max(z, 0);
    return sqrt(a * a + b * b + c * c) + min(max(x, max(y, z)), 0) - rounding;
  };

/** Диск или цилиндр с осью Z. `half` это половина его высоты. */
export const disc =
  ([cx, cy, cz]: Vector, radius: number, half: number, rounding = 0.004): Shape =>
  (px, py, pz) => {
    const x = px - cx;
    const y = py - cy;
    const aside = sqrt(x * x + y * y) - radius + rounding;
    return toRoundedCorner(aside, abs(pz - cz) - half + rounding, rounding);
  };

/** Диск с осью Y. */
export function discY([x, y, z]: Vector, radius: number, half: number, rounding?: number): Shape {
  const lying = disc([x, z, y], radius, half, rounding);
  return (px, py, pz) => lying(px, pz, py);
}

/** Диск с осью X. */
export function discX([x, y, z]: Vector, radius: number, half: number, rounding?: number): Shape {
  const turned = disc([z, y, x], radius, half, rounding);
  return (px, py, pz) => turned(pz, py, px);
}

/** Кольцо с осью Z: радиус кольца и радиус его прутка. */
export const ring =
  ([cx, cy, cz]: Vector, radius: number, thickness: number): Shape =>
  (px, py, pz) => {
    const x = px - cx;
    const y = py - cy;
    const z = pz - cz;
    const aside = sqrt(x * x + y * y) - radius;
    return sqrt(aside * aside + z * z) - thickness;
  };

/** Труба с осью Z: средний радиус, а затем половина толщины стенки и половина высоты. */
export const tube =
  ([cx, cy, cz]: Vector, radius: number, [wall, half]: [number, number], rounding = 0.004): Shape =>
  (px, py, pz) => {
    const x = px - cx;
    const y = py - cy;
    const aside = abs(sqrt(x * x + y * y) - radius) - wall + rounding;
    return toRoundedCorner(aside, abs(pz - cz) - half + rounding, rounding);
  };

/** Расстояние до полосы, если известны расстояния до тела под ней и до её края. */
export type Strip = (toBody: number, toEdge: number) => number;

/** Полоса на поверхности тела: высота над ним и половина толщины. */
export const strip =
  (height: number, thickness: number, rounding = 0.005): Strip =>
  (toBody, toEdge) =>
    toRoundedCorner(abs(toBody - height) - thickness + rounding, toEdge + rounding, rounding);

/**
 * Угол внутри одной из одинаковых долей круга: от минус половины доли до половины. Поэтому ряд
 * одинаковых заклёпок по кругу описан одной заклёпкой.
 */
export const withinShare = (angle: number, share: number) =>
  (angle / share - floor(angle / share + 0.5)) * share;

/** Шестерёнка с осью Z и пятью спицами. `half` это половина её толщины. */
export function gear(radius: number, half: number, teeth = 10): Shape {
  const rim = tube([0, 0, 0], radius * 0.72, [radius * 0.13, half], 0.003);
  const tooth = box([radius * 0.9, 0, 0], [radius * 0.14, radius * 0.13, half], 0.003);
  const hub = disc([0, 0, 0], radius * 0.22, half * 1.3, 0.003);
  const spoke = box([radius * 0.4, 0, 0], [radius * 0.3, radius * 0.07, half * 0.7], 0.003);
  const toothShare = (PI * 2) / teeth;
  const spokeShare = (PI * 2) / 5;
  return (x, y, z) => {
    const angle = atan2(y, x);
    const aside = sqrt(x * x + y * y);
    const toTooth = withinShare(angle, toothShare);
    const toSpoke = withinShare(angle, spokeShare);
    return min(
      rim(x, y, z),
      tooth(aside * cos(toTooth), aside * sin(toTooth), z),
      hub(x, y, z),
      spoke(aside * cos(toSpoke), aside * sin(toSpoke), z),
    );
  };
}
