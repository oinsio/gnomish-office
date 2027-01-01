import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { add, cross, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { degree } from "../../build/skeleton/rotations.ts";
import { NECK } from "../gnomes/knots.ts";
import { addAll, alongArc, angleBetween } from "./directions.ts";
import { fromMiddle, type HeadMap, outward, towards } from "./head-map.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { layNape, layTemples } from "./temples-and-nape.ts";
import { lean, pointed } from "./widths.ts";

const { abs, cos, max, min, PI, sign, sin } = Math;

/**
 * Чем короткая причёска гнома отличается от обычной. Числа `long`, `wide`, `puff`, `flick`, `rise` и
 * `curl` говорят, во сколько раз прядь длиннее, шире и пышнее, сильнее отлетает, поднимается и
 * загибается.
 */
export type CombedStyle = {
  long: number;
  wide: number;
  puff: number;
  flick: number;
  rise: number;
  curl: number;
  /** Насколько небрежнее лежат пряди. */
  mess: { flick: number; curl: number; wave: number };
  /** Поднимает кончики вверх, как язычки пламени. */
  lift: number;
  /** Уводит чёлку вбок. */
  side: number;
  /** Ширина пряди у корня. */
  root: number;
  /** Насколько прядь остаётся широкой к кончику. */
  tip: number;
  /** Какая доля прядей получает тонкую спутницу, которая рвёт край. */
  wisps: number;
  /** На сколько длиннее волосы на затылке. */
  nape: number;
};

const plainStyle: CombedStyle = {
  long: 1,
  wide: 1,
  puff: 1,
  flick: 1,
  rise: 1,
  curl: 1,
  mess: { flick: 1, curl: 1.1, wave: 1 },
  lift: 0,
  side: 0,
  root: 0.78,
  tip: 1.75,
  wisps: 0.75,
  nape: 0,
};
/** Так лежат волосы у пожилых гномов. */
export const messy: CombedStyle["mess"] = { flick: 1.25, curl: 1.4, wave: 1.3 };

/** Ряды от лба к затылку: на сколько градусов ряд дальше от края волос и сколько в нём прядей. */
const rows = [
  { beyond: 0, count: 17 },
  { beyond: 9, count: 17 },
  { beyond: 19, count: 16 },
  { beyond: 30, count: 16 },
  { beyond: 42, count: 15 },
  { beyond: 55, count: 14 },
  { beyond: 69, count: 12 },
  { beyond: 84, count: 10 },
  { beyond: 100, count: 8 },
];
type Row = { number: number; beyond: number; count: number };

const back = unit([0, -0.03, -1]);

/** Там, где торчит ухо, прядей нет: на рисунках ухо лежит поверх волос. */
const isOnEar = ([x, y, z]: Vector) => abs(x) > 0.2 && y < NECK + 0.35 && z > -0.16;

const widthOf = ({ root, tip }: CombedStyle) =>
  pointed({ start: root, widest: 0.2, bend: tip, tip: 0.95 });

/** Откуда растёт прядь: наклон, сторона и насколько близко она к макушке. */
type Root = { direction: Vector; side: number; top: number };

/** Место корня пряди или `null`, если там волосы не растут. */
function findRoot(
  { pick }: StrandLayer,
  { above, rootsAt }: HeadMap,
  { number, beyond, count }: Row,
  index: number,
): Root | null {
  const isFront = number < 1;
  const position = index + (number % 2 ? 0.5 : 0) + 0.5 * (1 - 1 / count);
  const turn = ((position / count) * 2 - 1) * (isFront ? 108 : 140) * degree + pick(-4, 4) * degree;
  if (abs(turn) > 140 * degree) return null;
  const edge = rootsAt(turn);
  if (edge === null) return null;
  const tilt = edge + (beyond + pick(-3, 3)) * degree - (isFront ? 0.045 : 0);
  if (tilt > 150 * degree) return null;
  const direction = towards(tilt, turn);
  if (isOnEar(above(direction, 0))) return null;
  return { direction, side: sign(turn || 1), top: clamp(cos(turn) * 0.8 + 0.25) };
}

/** Как лежит зачёсанная прядь. */
type Sweep = {
  /** Длина дуги. */
  length: number;
  /** Пышность у корня. */
  puff: number;
  /** Насколько отлетает кончик, куда он загибается вбок и насколько поднят. */
  flick: number;
  curl: number;
  rise: number;
  wave: number;
  /** Насколько прядь уходит вбок вместе с чёлкой. */
  drift: number;
};

/** Ось пряди, зачёсанной ото лба назад. */
function sweptPath({ radius }: HeadMap, root: Vector, sweep: Sweep): (share: number) => Vector {
  const { length, puff, flick, curl, rise, wave, drift } = sweep;
  const angle = angleBetween(root, back);
  const aside = unit(cross(root, back));
  return (t) => {
    const direction = alongArc(root, back, min(0.97, (length * t) / angle));
    const distance =
      radius(direction) +
      mix(-0.03, 0.018, step(0, 0.09, t)) +
      puff * (1 - max(0, 1 - t) ** 2.2) +
      flick * t ** 3.2;
    const bend = curl * t ** 2.6 + wave * sin(PI * min(1, t * 1.15));
    const shift = add(scale(aside, bend), [0, abs(direction[0]) * 0.09 * t ** 3, 0]);
    const [x, y, z] = add(fromMiddle(direction, distance), shift);
    return [x + drift * t ** 1.7, y + rise * t ** 4, z];
  };
}

/** Тонкая спутница рвёт край, поэтому причёска выглядит лохматой, а не слепленной. */
function layCompanion(
  { lay, pick, happens }: StrandLayer,
  path: (share: number) => Vector,
  { width, shade }: { width: number; shade: number },
) {
  const side = happens(0.5) ? -1 : 1;
  const start = pick(0.15, 0.4);
  const aside = unit(cross(subtract(path(0.55), path(0.45)), outward(path(0.5))));
  const height = pick(0.02, 0.06);
  const end = pick(0.95, 1.12);
  const away = pick(0.01, 0.06);
  lay({
    path: (t) => {
      const point = path(mix(start, end, t));
      return addAll(
        point,
        scale(aside, side * (width * 0.6 + away * t * t)),
        scale(outward(point), 0.004 + height * t * t),
      );
    },
    facing: outward,
    width: width * pick(0.2, 0.42),
    thickness: 0.016,
    segments: 7,
    shade: shade * pick(0.95, 1.15),
    root: 0.72,
    shape: lean,
  });
}

/** Кладёт прядь. Она ложится назад волной, а её кончик загибается, как язычок пламени. */
function laySwept(strands: StrandLayer, head: HeadMap, style: CombedStyle, root: Root & Row) {
  const { lay, pick, happens } = strands;
  const { direction, side, top, number } = root;
  const { mess } = style;
  const isFront = number < 1;
  const sweep: Sweep = {
    length: pick(50, 66) * degree * mix(0.85, 1.1, top) * style.long,
    puff: mix(0.035, 0.112, top) * pick(0.85, 1.15) * (number > 5 ? 0.8 : 1) * style.puff,
    flick: mix(0.05, 0.1, top) * pick(0.4, 1.5) * mess.flick * style.flick,
    curl: pick(-0.05, 0.1) * side * mess.curl * style.curl,
    wave: pick(-0.05, 0.05) * mess.wave,
    rise: pick(-0.02, 0.065) * mess.wave * style.rise + style.lift,
    drift: style.side * top,
  };
  const width = pick(0.05, 0.068) * mix(0.9, 1, top) * style.wide;
  const path = sweptPath(head, direction, sweep);
  const shade = mix(1.04, 0.82, number / 8);
  lay({
    path,
    facing: outward,
    width,
    thickness: 0.032,
    segments: number < 2 ? 14 : 11,
    shade,
    root: isFront ? 0.62 : 0.4,
    twist: pick(-0.4, 0.4),
    shape: widthOf(style),
  });
  if (happens(style.wisps)) layCompanion(strands, path, { width, shade });
}

/** Короткие волосы гнома, зачёсанные ото лба назад. */
export const growCombedBack =
  (own: Partial<CombedStyle>) =>
  (strands: StrandLayer, head: HeadMap): void => {
    const style = { ...plainStyle, ...own };
    for (const [number, row] of rows.entries()) {
      for (let index = 0; index < row.count; index++) {
        const root = findRoot(strands, head, { number, ...row }, index);
        if (root) laySwept(strands, head, style, { number, ...row, ...root });
      }
    }
    layTemples(strands, head, style.nape);
    layNape(strands, head, { longer: style.nape, shape: widthOf(style) });
  };
