import { findLanding, landOn } from "../../build/geometry/frame.ts";
import { step } from "../../build/geometry/numbers.ts";
import { add, scale } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import type { LayMoustache } from "./moustache.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { pointed } from "./widths.ts";

const { cos, sin } = Math;

/** Чем причёсывают бороду. */
export type BeardTools = {
  strands: StrandLayer;
  layMoustache: LayMoustache;
  /** Борода без прядей и череп. */
  beard: Shape;
  skull: Shape;
};

/** Прядь усов: её точки, половина ширины, толщина и насколько она светлая. */
export type Whisker = { points: Vector[]; width: number; thickness: number; shade: number };

/** Ширина прядей усов. */
export const whiskerWidth = pointed({ start: 0.62, widest: 0.3, bend: 1.9, tip: 0.9 });

/** Луч, который летит к середине бороды со стороны `angle` на высоте `y`. */
const rayAt = (angle: number, y: number, middle: number): [from: Vector, toward: Vector] => [
  [sin(angle) * 0.6, y, middle + cos(angle) * 0.6],
  [-sin(angle), 0, -cos(angle)],
];

/**
 * Находит точку на бороде: в какую сторону она от подбородка и на какой высоте. `axis` говорит, где на
 * этой высоте середина бороды.
 */
export const onBeard = (base: Shape, axis: (y: number) => number) => (angle: number, y: number) =>
  landOn(base, ...rayAt(angle, y, axis(y)));

/** То же для места, где борода могла уже кончиться. Тогда отдаёт `undefined`. */
export const findOnBeard = (base: Shape, middle: number) => (angle: number, y: number) =>
  findLanding(base, ...rayAt(angle, y, middle));

/** Прядь, которая растёт из кожи. */
type Growth = {
  root: Vector;
  /** Куда она тянется и какой длины. */
  way: Vector;
  length: number;
  /** Куда смотрит кожа и насколько прядь поднялась над ней. */
  normal: Vector;
  lift: (share: number) => number;
  /** Насколько её отнесло в сторону. */
  drift?: (share: number) => Vector;
};

const noDrift = (): Vector => [0, 0, 0];

/** Ось пряди. */
export const grow =
  ({ root, way, length, normal, lift, drift = noDrift }: Growth) =>
  (share: number): Vector =>
    add(root, add(scale(way, length * share), add(scale(normal, lift(share)), drift(share))));

/** Насколько прядь отходит от кожи сразу у корня. */
export const leaveSkin = (share: number): number => 0.014 * step(0, 0.2, share);
