import { mix, step } from "../../build/geometry/numbers.ts";
import type { Knot } from "../gnomes/knots.ts";
import type { HeadMap } from "./head-map.ts";
import { layPartedHair } from "./parted-hair.ts";
import { awayFromAxis, createSpine } from "./spine.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { longTail } from "./widths.ts";

const { max, PI, sin } = Math;

/** Толщина хвоста на доле его длины. */
function girth(share: number): number {
  if (share < 0.06) return 0.034;
  if (share < 0.4) return mix(0.034, 0.066, step(0.06, 0.4, share));
  return mix(0.066, 0.04, step(0.55, 1.05, share));
}

/**
 * Слои хвоста от середины наружу. `depth` говорит, на какой доле толщины лежит слой, `ends` говорит,
 * где кончаются пряди, а `loose` насколько они расходятся к концу.
 */
const layers: TailLayer[] = [
  { count: 7, depth: 0.3, shade: 0.6, width: 0.042, ends: [0.85, 0.98], loose: 0.01 },
  { count: 11, depth: 0.72, shade: 0.85, width: 0.036, ends: [0.86, 1.02], loose: 0.03 },
  { count: 16, depth: 1, shade: 1.02, width: 0.03, ends: [0.84, 1.06], loose: 0.05 },
  { count: 16, depth: 1.08, shade: 1.14, width: 0.009, ends: [0.7, 1.08], loose: 0.09 },
];
type TailLayer = {
  count: number;
  depth: number;
  shade: number;
  width: number;
  ends: [from: number, to: number];
  loose: number;
};

/** Пробор, зачёс к одному узлу и гладкий хвост, перекинутый через левое плечо. */
export const growSleekTail =
  ({ at, line }: Knot) =>
  (strands: StrandLayer, head: HeadMap): void => {
    const { lay, pick } = strands;
    const { placeAt } = createSpine(line, { segments: 40, aside: [0, 1, 0], length: 1.1 });
    layPartedHair(strands, head, { left: at, right: at });

    function layStrand(index: number, { count, depth, shade, width, ends, loose }: TailLayer) {
      const angle = ((index + pick(0.1, 0.9)) / count) * 2 * PI;
      const end = pick(...ends);
      const turn = pick(-0.25, 0.25);
      const phase = pick(0, 6);
      const place = (t: number) => {
        const share = t * end;
        const distance =
          girth(share) * depth + loose * max(0, t - 0.5) ** 2 + 0.004 * sin(phase + share * 7) * t;
        return placeAt(share, angle + turn * share, distance);
      };
      lay({
        path: (t) => place(t).point,
        facing: (point, t) => awayFromAxis(point, place(t)),
        width: width * pick(0.85, 1.15),
        thickness: 0.02,
        segments: 18,
        shade: shade * pick(0.92, 1.08),
        root: 0.75,
        twist: pick(-0.2, 0.2),
        shape: longTail,
        tail: (t) => t * end,
        fixed: true,
      });
    }

    for (const layer of layers) {
      for (let index = 0; index < layer.count; index++) layStrand(index, layer);
    }
  };
