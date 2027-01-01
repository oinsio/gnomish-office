import { landOn } from "../../build/geometry/frame.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import { add, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { NECK } from "../gnomes/knots.ts";
import { addAll } from "./directions.ts";
import { aroundHead, type HeadMap } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import type { WidthAlong } from "./widths.ts";

const { abs, PI, sign, sin } = Math;

const templeRows = 2;
const templeStrands = 7;

/** Кладёт прядь за ухом. Ряд `row` лежит тем выше над кожей, чем больше его номер. */
function layTemple(
  { lay, pick }: StrandLayer,
  { skull }: HeadMap,
  { side, row, index }: { side: number; row: number; index: number },
  longer: number,
) {
  const y = NECK + 0.38 - index * 0.052 - row * 0.02;
  const place: Vector = [side * (0.31 - row * 0.09), y, -0.14 - index * 0.03 - row * 0.07];
  const middle: Vector = [0, NECK + 0.2 + (y - NECK) * 0.4, -0.05];
  const outside = add(middle, scale(unit(subtract(place, middle)), 0.8));
  const skin = landOn(skull, outside, subtract(middle, place));
  const outward = skin.direct(0, 0, 1);
  const down = unit([
    side * pick(0, 0.4),
    mix(-0.1, -0.9, index / 6) + pick(-0.15, 0.15) - longer * 6,
    -0.75 + longer * 3,
  ]);
  const length = pick(0.17, 0.25) + longer;
  const bow = pick(-0.04, 0.04);
  const flick = longer ? 0.55 : 1;
  lay({
    path: (t) =>
      addAll(
        skin.origin,
        scale(down, length * t),
        scale(outward, 0.012 + row * 0.012 + 0.09 * t * t * flick),
        [0, bow * sin(PI * t), 0],
      ),
    facing: () => outward,
    width: pick(0.05, 0.066),
    thickness: 0.026,
    segments: 8,
    shade: 0.9,
    root: 0.6,
  });
}

/** Закрывает виски за ушами. `longer` говорит, на сколько пряди длиннее обычных. */
export function layTemples(strands: StrandLayer, head: HeadMap, longer: number) {
  for (const side of [-1, 1]) {
    for (let row = 0; row < templeRows; row++) {
      for (let index = 0; index < templeStrands; index++) {
        layTemple(strands, head, { side, row, index }, longer);
      }
    }
  }
}

const napeRows = 5;
const napeStrands = 12;

/**
 * Закрывает затылок под зачёсом короткими прядями в несколько рядов: нижний лежит у шеи, верхний
 * выходит из-под волос, зачёсанных ото лба.
 */
export function layNape(
  strands: StrandLayer,
  { above }: HeadMap,
  { longer, shape }: { longer: number; shape: WidthAlong },
) {
  const { lay, pick } = strands;

  function layStrand(row: number, index: number) {
    const position = index + (row % 2 ? 0.75 : 0.25) + pick(-0.15, 0.15);
    const fromBack = ((position / napeStrands) * 2 - 1) * 68;
    const side = sign(fromBack) || 1;
    const angle = 180 - abs(fromBack);
    const height = NECK + 0.09 + 0.075 * row + pick(-0.014, 0.014);
    const length = pick(0.15, 0.21) + longer * 0.5;
    const root = above(aroundHead(side, angle, height), 0);
    const lower = above(aroundHead(side, angle + pick(-5, 5), height - 0.1), 0);
    const down = scale(subtract(lower, root), 10);
    const outward = unit([root[0], 0, root[2]]);
    const bow = pick(-0.025, 0.025);
    const flick = pick(0.03, 0.075);
    lay({
      path: (t) =>
        addAll(
          root,
          scale(down, length * t),
          scale(outward, mix(-0.02, 0.03 + 0.006 * row, step(0, 0.16, t)) + flick * t * t),
          [bow * sin(PI * t), 0, 0],
        ),
      facing: () => outward,
      width: pick(0.044, 0.06),
      thickness: 0.024,
      segments: 9,
      shade: mix(0.8, 1, row / 4) * pick(0.92, 1.08),
      root: 0.75,
      shape,
    });
  }

  for (let row = 0; row < napeRows; row++) {
    for (let index = 0; index < napeStrands; index++) layStrand(row, index);
  }
}
