import { landOn } from "../../build/geometry/frame.ts";
import { mix } from "../../build/geometry/numbers.ts";
import { add, scale, unit } from "../../build/geometry/vectors.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { type GnomeName, KINDS, LOOK } from "../gnomes/kinds.ts";
import { NECK } from "../gnomes/knots.ts";
import { addAll } from "./directions.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { lean, pointedEvenly } from "./widths.ts";

const { max, min, PI, sin } = Math;

/** Бровь. Длины даны от середины лица, высоты от шеи. */
type Brow = {
  y: number;
  from: number;
  to: number;
  /** Насколько бровь выгнута, где вершина дуги и насколько ниже внешний конец. */
  arch: number;
  archShift: number;
  fall: number;
  /** Насколько опущен внутренний конец. */
  frown: number;
  /** Насколько одна бровь выше другой, в долях обычной разницы. */
  askew: number;
  width: number;
  thickness: number;
  /** Высота над кожей. */
  height: number;
  shade: number;
  /** Волоски, которые торчат из густой брови. */
  hairs?: { length: number; shade: number };
};

function ladyBrow(kind: GnomeName): Brow {
  const { w: width, ...brow } = (KINDS[kind].look ?? LOOK).brow;
  return {
    ...brow,
    width,
    archShift: 0.04,
    frown: 0,
    askew: 0.5,
    thickness: 0.013,
    height: 0.016,
  };
}

const manBrow: Omit<Brow, "y"> = {
  from: 0.052,
  to: 0.245,
  arch: 0.038,
  archShift: 0.12,
  fall: 0.032,
  frown: 0.03,
  askew: 1,
  width: 0.033,
  thickness: 0.026,
  height: 0.006,
  shade: 0.8,
  hairs: { length: 0.05, shade: 1 },
};
/** Чем отличаются брови пожилых гномов. */
const ownBrows: Partial<Record<GnomeName, Partial<Brow>>> = {
  elder: { width: 0.036, hairs: { length: 0.07, shade: 1 } },
  sage: { width: 0.042, frown: 0.05, shade: 1, hairs: { length: 0.05, shade: 1.15 } },
};

const isLady = (kind: GnomeName) => (KINDS[kind].like ?? kind) === "girl";

const browOf = (kind: GnomeName): Brow =>
  isLady(kind) ? ladyBrow(kind) : { ...manBrow, y: KINDS[kind].brow ?? 0.428, ...ownBrows[kind] };

const browWidth = pointedEvenly({ start: 0.6, widest: 0.1, bend: 1.7, tip: 0.8 });
const hairsPerBrow = 16;

/** Линия брови на плоскости: место и высота от шеи. */
const browLine =
  (brow: Brow, side: number) =>
  (t: number): [x: number, y: number] => {
    const lift = side > 0 ? 0.012 : -0.004;
    return [
      mix(brow.from, brow.to, t),
      brow.y +
        lift * brow.askew -
        brow.frown * max(0, 1 - t * 2.6) +
        brow.arch * sin(PI * min(1, t * 0.95 + brow.archShift)) -
        brow.fall * t,
    ];
  };

/** Кладёт обе брови на лицо гнома. */
export function layEyebrows({ lay, pick }: StrandLayer, kind: GnomeName, face: Shape) {
  const brow = browOf(kind);
  const skinAt = (x: number, y: number) => landOn(face, [x, NECK + y, 0.8], [0, 0, -1]);

  function layBrow(side: number) {
    const line = browLine(brow, side);
    const facing = skinAt(side * 0.14, brow.y + 0.02).direct(0, 0, 1);
    const placeAt = (t: number) => {
      const [x, y] = line(t);
      return skinAt(side * x, y).out(0, 0, brow.height);
    };
    lay({
      path: placeAt,
      facing: () => facing,
      width: brow.width,
      thickness: brow.thickness,
      segments: 12,
      root: 0.9,
      shade: brow.shade,
      shape: browWidth,
    });
    if (!brow.hairs) return;
    for (let index = 0; index < hairsPerBrow; index++) {
      const start = pick(0.02, 0.8);
      const up = index % 4 ? 1 : -1;
      const [x, y] = line(start);
      const [nextX, nextY] = line(min(1, start + 0.1));
      const alongBrow = unit([side * (nextX - x), nextY - y, 0]);
      const length = brow.hairs.length * pick(0.7, 1.2) * mix(1, 0.8, start);
      const along = unit(add(alongBrow, [0, up * pick(0.35, 0.75), -0.15 * start]));
      const shift: Vector = [0, up * brow.width * 0.3 * (1 - start * 0.6), 0.004];
      const root = add(placeAt(start), shift);
      lay({
        path: (t) =>
          addAll(
            root,
            scale(along, length * t),
            scale(facing, 0.006 * sin(PI * t) - 0.02 * t * t * start),
          ),
        facing: () => facing,
        width: brow.width * pick(0.22, 0.36),
        thickness: 0.009,
        segments: 6,
        root: 0.95,
        shade: pick(0.72, 0.98) * brow.hairs.shade,
        shape: lean,
      });
    }
  }

  for (const side of [-1, 1]) layBrow(side);
}
