import { findLanding, landOn } from "../../build/geometry/frame.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { add, scale } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";

const { cos, max, PI, sin } = Math;

/** Во сколько раз прядь уже своей полной ширины на доле `share` от корня. */
type Taper = (share: number) => number;

/** Вид пряди. */
export type LockLook = {
  /** Красить ли белым: у таких прядей своя краска. */
  white?: boolean;
  /** Очки такой пряди не мешают. */
  fixed?: boolean;
  /** Число звеньев. */
  n?: number;
  /** Насколько прядь светлая и насколько темнее у корня. */
  shade?: number;
  root?: number;
  /** На какой угол она закручена. */
  twist?: number;
  shape?: Taper;
};

/** Половина ширины пряди, её толщина и вид. */
type LockMeasures = [halfWidth: number, thickness: number, look?: LockLook];

/** Кладёт прядь: её ось, куда смотрит лицевая сторона и мерки. */
type AddLock = (
  path: (share: number) => Vector,
  normal: (point: Vector, share: number) => Vector,
  ...measures: LockMeasures
) => void;

/** Кладёт прядь усов с одной стороны: 1 слева и -1 справа. Высота точек отсчитана от шеи. */
type AddWhisker = (side: number, points: Vector[], ...measures: LockMeasures) => void;

/** Чем причёсывают бороду. */
export type BeardTools = {
  lock: AddLock;
  tache: AddWhisker;
  /** Случайное число от и до. Порядок вопросов важен, потому что от него зависит каждая прядь. */
  r: (from: number, to: number) => number;
  /** Борода без прядей и череп. */
  shape: Shape;
  skull: Shape;
};

/** Прядь усов: её точки, половина ширины, толщина и насколько она светлая. */
export type Whisker = { points: Vector[]; width: number; thickness: number; shade: number };

/**
 * Прядь от корня до кончика: до доли `peak` она расширяется, а потом сходится на нет. `start` это
 * ширина у корня. Чем больше `belly`, тем дольше прядь широкая, а чем больше `point`, тем острее
 * кончик.
 */
export const taper =
  (peak: number, start: number, { belly, point }: { belly: number; point: number }): Taper =>
  (share) =>
    share < peak
      ? mix(start, 1, sin(((share / peak) * PI) / 2))
      : max(0, 1 - ((share - peak) / (1 - peak)) ** belly) ** point;

/** Пряди усов. */
export const whiskerTaper = taper(0.3, 0.62, { belly: 1.9, point: 0.9 });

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
