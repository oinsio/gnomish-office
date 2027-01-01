import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { add, cross, scale, unit } from "../../build/geometry/vectors.ts";
import type { Knot } from "../gnomes/knots.ts";
import { awayFromAxis, createSpine, type Spine } from "./spine.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { layStrayHair } from "./stray-hairs.ts";
import { drawn } from "./widths.ts";

const { max, PI, sin } = Math;

/** Толщина хвоста обычного размера на доле его длины. */
function girth(share: number): number {
  if (share < 0.05) return 0.058;
  if (share < 0.45) return mix(0.058, 0.215, sin((((share - 0.05) / 0.4) * PI) / 2) ** 0.85);
  return mix(0.215, 0.13, step(0.45, 1.05, share));
}

/**
 * Слой хвоста. `depth` говорит, на какой доле толщины он лежит, `ends` говорит, где кончаются пряди, а
 * `flick` насколько отлетают их кончики.
 */
type TailLayer = {
  count: number;
  depth: number;
  shade: number;
  width: number;
  ends: [from: number, to: number];
  flick: number;
};
const layers: TailLayer[] = [
  { count: 13, depth: 0.32, shade: 0.6, width: 0.07, ends: [0.78, 0.98], flick: 0.05 },
  { count: 20, depth: 0.68, shade: 0.84, width: 0.066, ends: [0.74, 1.04], flick: 0.11 },
  { count: 25, depth: 1, shade: 1.03, width: 0.062, ends: [0.66, 1.1], flick: 0.15 },
  // Короткие пряди выбиваются из хвоста по всей длине, поэтому край у него рваный.
  { count: 16, depth: 1.02, shade: 1.06, width: 0.038, ends: [0.46, 0.74], flick: 0.085 },
];
const strayCount = 30;

/** Пышный хвост. `size` говорит, во сколько раз он тоньше хвоста гномки. */
export function layFluffyTail(strands: StrandLayer, { axis, line }: Knot, size: number) {
  const { lay, pick, happens } = strands;
  const spine = createSpine(line, {
    segments: 48,
    aside: cross(axis, [1, 0, 0.01]),
    length: 1.15,
  });

  /** Прядь идёт вдоль хвоста, а её конец загибается наружу и вверх, как язычок. */
  function layStrand(index: number, layer: TailLayer) {
    const angle = ((index + 0.5 * pick(0.2, 1.8)) / layer.count) * 2 * PI;
    const end = pick(...layer.ends);
    const turn = pick(-0.3, 0.6);
    const flick = size * layer.flick * pick(0.35, 1.5);
    const curl = pick(0.35, 1.1) * (happens(0.5) ? -1 : 1);
    const wave = pick(0.01, 0.03);
    const phase = pick(0, 6);
    const place = (t: number) => {
      const share = t * end;
      const bend = max(0, t - 0.55) / 0.45;
      const distance =
        size * girth(share) * layer.depth +
        flick * (bend * bend * 1.25) +
        wave * sin(phase + share * 9) * t;
      return spine.placeAt(
        share - ((0.09 * flick) / 0.1) * bend ** 3 * 0.5,
        angle + turn * share + curl * bend * bend * 0.55,
        distance,
      );
    };
    lay({
      path: (t) => place(t).point,
      facing: (point, t) => awayFromAxis(point, place(t)),
      width: size * layer.width * pick(0.8, 1.2),
      thickness: size * 0.034,
      segments: 20,
      shade: layer.shade * pick(0.86, 1.1),
      root: 0.42,
      twist: pick(-0.35, 0.35),
      shape: drawn,
      tail: (t) => clamp(t * end),
      fixed: true,
    });
  }

  for (const layer of layers) {
    for (let index = 0; index < layer.count; index++) layStrand(index, layer);
  }
  layTailStrays(strands, spine, size);
}

/** Волоски, которые выбиваются из хвоста. */
function layTailStrays(strands: StrandLayer, { placeAt, directionAt }: Spine, size: number) {
  const { pick } = strands;
  for (let index = 0; index < strayCount; index++) {
    const share = pick(0.12, 0.98);
    const place = placeAt(share, pick(0, 2 * PI), size * girth(share) * 0.98);
    const facing = awayFromAxis(place.point, place);
    layStrayHair(strands, {
      root: place.point,
      along: unit(add(scale(directionAt(share), pick(0.6, 1.1)), scale(facing, pick(0.4, 1)))),
      facing,
      length: size * pick(0.1, 0.2),
      sag: size * pick(0.02, 0.12),
      width: size * pick(0.005, 0.012),
      onTail: share,
    });
  }
}
