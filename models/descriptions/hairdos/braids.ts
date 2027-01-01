import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { add, cross, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import type { Knot } from "../gnomes/knots.ts";
import { acrossAxis } from "./directions.ts";
import type { HeadMap } from "./head-map.ts";
import { layPartedHair } from "./parted-hair.ts";
import { awayFromAxis, createSpine, type Spine } from "./spine.ts";
import type { StrandLayer } from "./strand-layer.ts";
import { even, longTail, plump } from "./widths.ts";

const { max, min, PI, sin } = Math;

/** Узел косы: `tie` говорит, в какой доле длины стоит кольцо. Ниже висит кисточка. */
type BraidKnot = Knot & { tie: number };

type Braid = {
  /** Точка оси и направление, в котором идёт ось. */
  axisAt: (share: number) => Vector;
  alongAt: (share: number) => Vector;
  spine: Spine;
  tie: number;
};

function createBraid({ line, tie }: BraidKnot, side: number): Braid {
  const axisAt = (share: number): Vector => {
    const [x, y, z] = line(clamp(share));
    return [side * x, y, z];
  };
  const alongAt = (share: number) =>
    unit(subtract(axisAt(min(1, share + 0.02)), axisAt(max(0, share - 0.02))));
  const spine = createSpine(axisAt, { segments: 40, aside: [0, 1, 0], length: 1.1 });
  return { axisAt, alongAt, spine, tie };
}

/** Наружная сторона косы: та, которую видно спереди. */
const outerSide = ([x, , z]: Vector, along: Vector): Vector =>
  acrossAxis([x, 0.05, z + 0.04], along);

const halfWidth = (share: number, tie: number) =>
  mix(0.046, 0.03, share / tie) * step(-0.06, 0.08, share);

const coreCount = 7;

/** Сердцевина закрывает просветы между звеньями. */
function layCore({ lay }: StrandLayer, { spine, axisAt, tie }: Braid) {
  for (let index = 0; index < coreCount; index++) {
    const angle = (index / coreCount) * 2 * PI;
    lay({
      path: (t) => spine.placeAt(t * tie, angle, halfWidth(t * tie, tie) * 0.42).point,
      facing: (point, t) => unit(subtract(point, axisAt(t * tie))),
      width: 0.022,
      thickness: 0.012,
      segments: 16,
      shape: even,
      root: 1,
      shade: 0.55,
      grain: (t) => 0.1 + 0.5 * t,
      tail: (t) => t * tie,
      fixed: true,
    });
  }
}

const linkCount = 15;

/**
 * Кладёт одно звено косы. Оно идёт от края вниз к середине и прячется под следующее звено с другой
 * стороны. `isBack` значит, что звено лежит сзади.
 */
function layLink({ lay, pick }: StrandLayer, braid: Braid, index: number, isBack: boolean) {
  const { axisAt, alongAt, tie } = braid;
  const edge = index % 2 ? 1 : -1;
  const facingSign = isBack ? -1 : 1;
  const start = (index / linkCount) * tie;
  const span = (2.5 / linkCount) * tie;
  const shareAt = (t: number) => clamp(start + span * t, 0, tie);
  const width = halfWidth(start + span * 0.4, tie);

  const linkPath = (aside: number, above: number) => (t: number) => {
    const share = shareAt(t);
    const axis = axisAt(share);
    const along = alongAt(share);
    const outer = outerSide(axis, along);
    const half = halfWidth(share, tie);
    const towardsEdge = edge * half * (mix(0.82, -0.42, step(0, 1, t)) + aside);
    const height =
      half * (mix(-0.2, 0.3, step(0, 0.3, t)) + 0.55 * sin(PI * min(1, t * 1.1)) + above);
    return add(
      axis,
      add(scale(cross(along, outer), towardsEdge), scale(scale(outer, facingSign), height)),
    );
  };
  const common = {
    facing: (point: Vector) => scale(outerSide(point, alongAt(start + span * 0.5)), facingSign),
    segments: 8,
    shape: plump,
    grain: (t: number) => 0.06 + 0.8 * (start + span * t),
    tail: shareAt,
    fixed: true,
  };
  lay({
    ...common,
    path: linkPath(0, 0),
    width: width * 0.78,
    thickness: 0.03,
    root: 0.62,
    shade: pick(0.82, 0.98) * (isBack ? 0.85 : 1),
  });
  if (isBack) return;
  // Две тонкие прядки сверху показывают, что звено сплетено из волос.
  for (const aside of [-0.22, 0.2]) {
    lay({
      ...common,
      path: linkPath(aside + pick(-0.05, 0.05), 0.16),
      width: width * pick(0.16, 0.26),
      thickness: 0.012,
      root: 0.7,
      shade: pick(1, 1.2),
    });
  }
}

/** Кисточка под кольцом: тёмная середина и светлые пряди снаружи. */
function layBrush({ lay, pick }: StrandLayer, { spine, tie }: Braid) {
  for (const { count, depth, shade } of [
    { count: 8, depth: 0.45, shade: 0.75 },
    { count: 13, depth: 1, shade: 1.04 },
  ]) {
    for (let index = 0; index < count; index++) {
      const angle = ((index + pick(0.1, 0.9)) / count) * 2 * PI;
      const end = pick(0.93, 1.09);
      const shareAt = (t: number) => mix(tie - 0.02, end, t);
      const placeAt = (t: number) => {
        const swell = mix(0.022, 0.034, sin(PI * min(1, t * 1.2)));
        return spine.placeAt(shareAt(t), angle, depth * swell);
      };
      lay({
        path: (t) => placeAt(t).point,
        facing: (point, t) => awayFromAxis(point, placeAt(t)),
        width: pick(0.013, 0.02),
        thickness: 0.014,
        segments: 9,
        shape: longTail,
        root: 0.7,
        shade: shade * pick(0.92, 1.1),
        grain: (t) => 0.7 + 0.3 * t,
        tail: shareAt,
        fixed: true,
      });
    }
  }
}

/** Пробор, зачёс к двум узлам и две косы на груди. Узел задаёт левую косу, правая ей зеркальна. */
export const growBraids =
  (knot: BraidKnot) =>
  (strands: StrandLayer, head: HeadMap): void => {
    const [x, y, z] = knot.at;
    layPartedHair(strands, head, { left: knot.at, right: [-x, y, z] });
    for (const side of [-1, 1]) {
      const braid = createBraid(knot, side);
      layCore(strands, braid);
      for (const isBack of [true, false]) {
        for (let index = -1; index < linkCount; index++) layLink(strands, braid, index, isBack);
      }
      layBrush(strands, braid);
    }
  };
