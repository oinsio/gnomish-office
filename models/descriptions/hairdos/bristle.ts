import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { degree } from "../../build/skeleton/rotations.ts";
import { NECK } from "../gnomes/knots.ts";
import { addAll } from "./directions.ts";
import { type HeadMap, MIDDLE } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { pointedEvenly } from "./widths.ts";

const { abs, atan2, cos, max, PI, sin, sqrt } = Math;

const tuftCount = 560;
/** Если поворачивать на этот угол, вихры ложатся ровно и не складываются в ряды. */
const goldenAngle = PI * (3 - sqrt(5));
const width = pointedEvenly({ start: 0.75, widest: 0.25, bend: 1.5, tip: 0.95 });

/** Ухо закрывает кожу между этими углами, если считать от лица. */
const isBehindEar = (angle: number, height: number) =>
  angle > 86 && angle < 112 && height < NECK + 0.35;

/** Кладёт один вихор в стороне `direction`. `isTemple` значит, что он растёт перед ухом. */
function layTuft({ lay, pick }: StrandLayer, direction: Vector, root: Vector, isTemple: boolean) {
  const [x, y, z] = direction;
  const top = clamp((root[1] - NECK - 0.12) / 0.42);
  const front = step(-0.05, 0.22, root[2]);
  const outward = unit([x, y * 1.1, z]);
  const flow = unit([
    x * 0.5 + pick(-0.3, 0.3),
    mix(-0.9, 0.75, top) + pick(-0.15, 0.2),
    mix(-0.5, 0.25, front) + pick(-0.2, 0.2),
  ]);
  // На виске перед ухом волосы короткие и прижаты.
  const length =
    mix(0.085, 0.135, top) * mix(1, 1.3, front * top) * pick(0.8, 1.2) * (isTemple ? 0.75 : 1);
  const lying = isTemple ? 0.8 : mix(0.95, 0.42, top);
  const bow = pick(-0.02, 0.02);
  lay({
    path: (t) =>
      addAll(
        root,
        scale(outward, length * t * (1 - lying * 0.55 * t)),
        scale(flow, length * lying * t * t),
        [bow * sin(PI * t), 0, 0],
      ),
    facing: () => unit(subtract(outward, scale(flow, 0.9))),
    width: pick(0.027, 0.04),
    thickness: 0.022,
    segments: 5,
    root: 0.5,
    shade: mix(0.82, 1.06, top) * pick(0.92, 1.1),
    twist: pick(-0.4, 0.4),
    shape: width,
  });
}

/** Ёжик: короткие вихры торчат по всей голове. Надо лбом они длиннее, а у шеи прижаты. */
export function growBristle(strands: StrandLayer, { above, hairline }: HeadMap) {
  for (let index = 0; index < tuftCount; index++) {
    const y = 1 - (1.62 * (index + 0.5)) / tuftCount;
    const aside = sqrt(max(0, 1 - y * y));
    const turn = index * goldenAngle + strands.pick(-0.05, 0.05);
    const direction = unit([aside * sin(turn), y, aside * cos(turn)]);
    const fromFace = atan2(abs(direction[0]), direction[2]) / degree;
    const isTemple = fromFace <= 86 && MIDDLE[1] + direction[1] * 0.4 < NECK + 0.42;
    const root = above(direction, isTemple ? 0.018 : -0.012);
    if (hairline(...root) < 0 || isBehindEar(fromFace, root[1])) continue;
    layTuft(strands, direction, root, isTemple);
  }
}
