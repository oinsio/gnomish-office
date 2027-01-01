import { cut } from "../../build/geometry/blend.ts";
import { type Frame, inFrame } from "../../build/geometry/frame.ts";
import { box, strip } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { nearest } from "./nearest.ts";

const { abs, max } = Math;

/** Половины ширины, высоты и толщины. */
export type PouchSize = [width: number, height: number, thickness: number];

/** Кладёт одно и то же тело в каждое из мест. */
export const inEach = (frames: Frame[], shape: Shape): Shape =>
  nearest(...frames.map((frame) => inFrame(frame, shape)));

/** Прямоугольная сумка. `narrowing` говорит, насколько она сужается к дну. */
export function pouch([width, height, thickness]: PouchSize, narrowing: number): Shape {
  const body = box([0, 0, 0], [width, height, thickness], 0.02);
  return (x, y, z) => body(x / (1 - narrowing * (y / height)), y, z);
}

/** Клапан на сумке. `low` говорит, на какой доле высоты он кончается. */
export function flap([width, height, thickness]: PouchSize, low: number): Shape {
  const body = box([0, 0, 0], [width, height, thickness], 0.022);
  const cover = strip(0.006, 0.0075, 0.005);
  return (x, y, z) => {
    const aside = abs(x);
    const toEdge = max(
      aside - width - 0.006,
      y - height - 0.012,
      height * low - y + (0.35 * aside * aside) / width,
    );
    return cover(body(x, y, z), toEdge);
  };
}

/** Ремешок вокруг тела на высоте `height`. */
export const strapAround = (body: Shape, height: number): Shape => {
  const strap = strip(0.004, 0.006, 0.004);
  return (x, y, z) => strap(body(x, y, z), abs(y - height) - 0.018);
};

/** Сумка без крышки. */
export function openPouch(size: PouchSize, narrowing: number): Shape {
  const [width, height, thickness] = size;
  const body = pouch(size, narrowing);
  const inside = box([0, height, 0], [width - 0.014, 0.05, thickness - 0.014], 0.012);
  return (x, y, z) => cut(body(x, y, z), inside(x, y, z), 0.006);
}
