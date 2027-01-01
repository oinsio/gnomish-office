import { mix } from "../../build/geometry/numbers.ts";
import { add, cross, scale, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import type { Knot } from "../gnomes/knots.ts";
import { addAll } from "./directions.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { tapered, vanishing } from "./widths.ts";

const { cos, PI, sin } = Math;

/**
 * Поверхность пучка похожа на бублик. Место на ней задают угол вокруг узла, угол вокруг самого
 * валика и глубина: 1 значит на поверхности.
 */
function createRoll({ at, axis }: Knot) {
  const right = unit(cross(axis, [1, 0, 0.2]));
  const up = cross(axis, right);
  const middle = add(at, scale(axis, 0.045));
  return (around: number, across: number, depth: number): { point: Vector; facing: Vector } => {
    const outward = add(scale(right, cos(around)), scale(up, sin(around)));
    const shift = add(
      scale(outward, 0.074 + 0.062 * depth * cos(across)),
      scale(axis, 0.062 * depth * sin(across)),
    );
    return {
      point: add(middle, shift),
      facing: add(scale(outward, cos(across)), scale(axis, sin(across))),
    };
  };
}

/** Слои пучка от середины наружу. */
const layers = [
  { count: 12, depth: 0.7, width: 0.05, thickness: 0.03, shade: 0.62 },
  { count: 18, depth: 0.95, width: 0.036, thickness: 0.03, shade: 0.92 },
  { count: 16, depth: 1.05, width: 0.02, thickness: 0.02, shade: 1.08 },
  { count: 12, depth: 1.12, width: 0.006, thickness: 0.008, shade: 1.2 },
];
const wound = tapered({ start: 0.5, grownAt: 0.2, thinsFrom: 0.65, end: 0.35 });
const tipCount = 9;
const tipWidth = vanishing(0.6);

/** Пучок: пряди обвивают узел по кругу и уходят в середину. */
export function layBun({ lay, pick }: StrandLayer, knot: Knot) {
  const placeOnRoll = createRoll(knot);

  function windStrand(index: number, layer: (typeof layers)[number]) {
    const from = ((index + pick(0, 0.8)) / layer.count) * 2 * PI;
    const fromAcross = pick(-1.5, -0.7);
    const turn = pick(1.9, 2.7);
    const toAcross = pick(1.7, 2.5);
    const phase = pick(0, 6);
    const placeAt = (t: number) =>
      placeOnRoll(
        from + turn * t,
        mix(fromAcross, toAcross, t),
        layer.depth + 0.05 * sin(phase + t * 5),
      );
    lay({
      path: (t) => placeAt(t).point,
      facing: (_, t) => placeAt(t).facing,
      width: layer.width * pick(0.85, 1.2),
      thickness: layer.thickness,
      segments: 14,
      shade: layer.shade * pick(0.9, 1.1),
      root: 0.7,
      twist: pick(-0.2, 0.2),
      shape: wound,
      fixed: true,
    });
  }

  for (const layer of layers) {
    for (let index = 0; index < layer.count; index++) windStrand(index, layer);
  }
  // Кончики выбиваются из пучка, потому что его скрутили наспех, перед работой.
  for (let index = 0; index < tipCount; index++) {
    const { point, facing } = placeOnRoll(pick(0, 2 * PI), pick(-0.4, 1.4), 1);
    const along = unit(cross(facing, knot.axis));
    lay({
      path: (t) =>
        addAll(point, scale(along, 0.1 * t), scale(facing, 0.075 * t * (1 - 0.4 * t)), [
          0,
          -0.03 * t * t,
          0,
        ]),
      facing: () => facing,
      width: pick(0.006, 0.012),
      thickness: 0.008,
      segments: 7,
      root: 0.8,
      shade: pick(1, 1.15),
      shape: tipWidth,
      fixed: true,
    });
  }
}
