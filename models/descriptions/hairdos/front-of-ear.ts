import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { add, mixVectors } from "../../build/geometry/vectors.ts";
import { NECK } from "../gnomes/knots.ts";
import { bendThrough, facingOfDraped } from "./directions.ts";
import { aroundHead, type HeadMap } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { smoothFine, tuft } from "./widths.ts";

const { PI, sin } = Math;

/** Места от 0 до 1, которые разложены почти поровну. */
export const spread = ({ pick }: StrandLayer, count: number): number[] =>
  Array.from({ length: count }, (_, index) => clamp((index + 0.5 + pick(-0.3, 0.3)) / count));

/** Слои от кожи наружу. */
const layers = [
  { count: 15, height: 0.034, width: 0.03, shade: 0.8 },
  { count: 19, height: 0.041, width: 0.021, shade: 0.94 },
  { count: 17, height: 0.047, width: 0.013, shade: 1.06 },
  { count: 9, height: 0.05, width: 0.006, shade: 1.18 },
];
const fluffCount = 5;

/** На какой высоте начинаются волосы под этим углом. */
function edgeHeight({ above, hairline }: HeadMap, side: number, angle: number): number {
  let height = NECK + 0.06;
  while (height < NECK + 0.5 && hairline(...above(aroundHead(side, angle, height), 0)) < 0) {
    height += 0.004;
  }
  return height;
}

/** Куда кладут пряди: слой, голова и сторона, 1 слева и -1 справа. */
type Ground = { strands: StrandLayer; head: HeadMap; side: number };

function layStrand(
  ground: Ground,
  place: number,
  { height, width, shade }: (typeof layers)[number],
) {
  const { strands, head, side } = ground;
  const { lay, pick } = strands;
  const angle = mix(49, 92, place);
  const endAngle = mix(90, 99, place);
  const edge = edgeHeight(head, side, angle);
  const root = aroundHead(side, angle - 1, edge - 0.008);
  const middle = aroundHead(
    side,
    mix(angle, endAngle, 0.62),
    mix(edge, NECK + 0.4, mix(0.3, 0.42, place)),
  );
  const end = aroundHead(side, endAngle, NECK + mix(0.445, 0.385, place));
  lay({
    path: (t) => {
      const direction = bendThrough([root, middle, end], t);
      const aboveNeck = head.above(direction, 0)[1] - NECK;
      return head.above(
        direction,
        mix(-0.02, height, step(0, 0.16, t)) * mix(1, 0.3, step(0.335, 0.38, aboveNeck)),
      );
    },
    facing: facingOfDraped,
    width: width * pick(0.85, 1.15),
    thickness: 0.013,
    segments: 12,
    shape: tuft,
    root: 0.92,
    shade: shade * pick(0.94, 1.06),
    grain: (t) => 0.05 + t * 0.25,
  });
}

/** Короткий пушок перед ухом сходит на нет вниз. */
function layFluff({ strands, head, side }: Ground, index: number) {
  const { lay, pick } = strands;
  const { above } = head;
  const angle = mix(76, 85, (index + pick(0.2, 0.8)) / fluffCount);
  const top = edgeHeight(head, side, angle) + 0.012;
  const length = pick(0.035, 0.075);
  const bow = pick(-0.01, 0.01);
  const from = above(aroundHead(side, angle, top), 0.02);
  const to = above(aroundHead(side, angle + 4, top - length), 0.006);
  lay({
    path: (t) => add(mixVectors(from, to, t), [0, 0, bow * sin(PI * t)]),
    facing: facingOfDraped,
    width: pick(0.004, 0.008),
    thickness: 0.005,
    segments: 6,
    shape: smoothFine,
    root: 0.95,
    shade: pick(0.9, 1.05),
    grain: (t) => 0.05 + t * 0.2,
  });
}

/**
 * Висок перед ухом. Пряди начинаются вдоль всего края волос, веером сходятся над ухом и прячутся под
 * волосы, зачёсанные ото лба. Поэтому перед ухом нет ни просвета, ни обрубленных концов.
 */
export function layFrontOfEar(strands: StrandLayer, head: HeadMap, side: number) {
  const ground: Ground = { strands, head, side };
  for (const layer of layers) {
    for (const place of spread(strands, layer.count)) layStrand(ground, place, layer);
  }
  for (let index = 0; index < fluffCount; index++) layFluff(ground, index);
}
