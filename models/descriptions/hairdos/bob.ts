import { curve } from "../../build/geometry/curve.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { NECK } from "../gnomes/knots.ts";
import { alongArc, BROAD, facingOfDraped } from "./directions.ts";
import { BACK, blunt, EAR, FACE } from "./hanging-strand.ts";
import { aroundHead, besideParting, type HeadMap, outward } from "./head-map.ts";
import { layShortNape } from "./short-nape.ts";
import type { StrandLayer } from "./strand-layer.ts";
import type { StrandLook } from "./strand-mesh.ts";
import { fine } from "./widths.ts";

const { max, min, PI, sin, sqrt } = Math;

/** Пробор сдвинут влево, поэтому справа волосы проходят через лоб, а слева сразу уходят к виску. */
const PARTING = 0.2;

/** Направление на точку лица. Высота дана от шеи. */
const atFace = (x: number, y: number): Vector =>
  outward([x, NECK + y, sqrt(max(0.01, 0.1 - x * x))]);

/** Край волос у лица: через какие точки он идёт от пробора до скулы. */
const faceEdge = {
  right: [atFace(0.035, 0.555), atFace(-0.08, 0.505), atFace(-0.18, 0.44), atFace(-0.258, 0.35)],
  left: [atFace(0.14, 0.545), atFace(0.195, 0.49), atFace(0.243, 0.42), atFace(0.283, 0.34)],
};

/** Прядь под началом пробора: точки лица и высота над кожей. */
const underParting: [x: number, y: number, height: number][] = [
  [0, 0.535, -0.012],
  [0.035, 0.549, 0.008],
  [0.068, 0.554, 0.012],
  [0.1, 0.55, 0.008],
  [0.135, 0.536, -0.012],
];

type SheetStrand = StrandLook & {
  /** 1 слева и -1 справа. */
  side: number;
  /** Под каким углом ложится прядь: от `FACE` у лица до 180 на затылке. */
  angle: number;
  /** Высота над кожей. */
  height: number;
};

/** Слой полотна. `look` каждый раз выбирает новые случайные размеры. */
type Layer = {
  count: number;
  look: (pick: StrandLayer["pick"]) => Omit<SheetStrand, "side" | "angle">;
};

/** Слои от кожи наружу. */
const layers: Layer[] = [
  { count: 28, look: () => ({ height: 0.006, width: 0.056, thickness: 0.014, shade: 0.6 }) },
  {
    count: 34,
    look: (pick) => ({ height: 0.018, width: 0.044, thickness: 0.015, shade: pick(0.84, 0.94) }),
  },
  {
    count: 38,
    look: (pick) => ({ height: 0.028, width: 0.032, thickness: 0.014, shade: pick(0.94, 1.06) }),
  },
  {
    count: 26,
    look: (pick) => ({
      height: 0.034,
      width: pick(0.008, 0.013),
      thickness: 0.008,
      shade: pick(1.02, 1.14),
    }),
  },
];

/** Прячется ли прядь под этим углом за ухо: 1 значит да, 0 нет. */
const hiddenByEar = (angle: number) =>
  step(EAR.from + 3, EAR.from + 5, angle) * step(EAR.to - 5, EAR.to - 9, angle);

const stepsOnHead = 6;

/** Путь по голове от пробора до самого широкого места. */
function layOnHead({ above }: HeadMap, side: number, angle: number, height: number): Vector[] {
  const fromFace = clamp((angle - FACE) / (EAR.from - FACE));
  const isFront = fromFace < 1;
  const rootAngle = isFront ? mix(27, 84, fromFace) : mix(84, 124, step(EAR.from, 165, angle));
  const root = besideParting(side * 0.25, rootAngle, PARTING);
  const end = aroundHead(side, angle);
  const edge = curve([root, ...(side > 0 ? faceEdge.left : faceEdge.right)]);
  const points = [above(root, mix(-0.03, height, step(0, 0.14, fromFace)))];
  for (let index = 1; index <= stepsOnHead; index++) {
    const t = index / stepsOnHead;
    const free = alongArc(root, end, t);
    const direction = isFront ? unit(alongArc(unit(edge(t)), free, step(0, 1, fromFace))) : free;
    points.push(above(direction, height + 0.034 * sin(PI * min(0.8, t)) ** 0.7));
  }
  return points;
}

/**
 * Ниже скулы волосы висят отвесно, а концы подвёрнуты внутрь. Спереди они чуть длиннее, чем сзади.
 * Прядь над ухом короткая: она прячется за него.
 */
function hangDown({ pick }: StrandLayer, [x, y, z]: Vector, angle: number): Vector[] {
  const isHidden = hiddenByEar(angle) > 0.5;
  const away = unit([x, 0, z + 0.03]);
  const end = isHidden
    ? BROAD - 0.09
    : NECK + mix(-0.035, 0.01, step(FACE, 150, angle)) + pick(-0.007, 0.007);
  return [0.3, 0.6, 0.85, 1].map((t) => {
    const bend = isHidden ? -0.06 * t : 0.02 * sin(PI * min(1, t * 1.1)) - 0.034 * t ** 3;
    return [x + away[0] * bend, mix(y, end, t), z + away[2] * bend];
  });
}

/**
 * Гладкое каре: волосы лежат одним полотном от бокового пробора, огибают висок и кончаются ровной
 * линией у подбородка. Возле уха полотно расходится: одна часть висит перед ним, другая за ним.
 */
export function growBob(strands: StrandLayer, head: HeadMap) {
  const { lay, pick } = strands;

  function layStrand({ side, angle, height, ...look }: SheetStrand) {
    const points = layOnHead(head, side, angle, height + pick(-0.002, 0.002));
    points.push(...hangDown(strands, points.at(-1) as Vector, angle));
    lay({
      path: curve(points),
      facing: facingOfDraped,
      segments: 20,
      shape: blunt,
      root: 0.86,
      ...look,
    });
  }

  function layLayer(side: number, { count, look }: Layer) {
    for (let index = 0; index < count; index++) {
      const angle = mix(FACE + 1, BACK, (index + 0.5 + pick(-0.12, 0.12)) / count);
      layStrand({ side, angle, ...look(pick) });
    }
  }

  // Прядь под началом пробора ровняет край у лба.
  lay({
    path: curve(underParting.map(([x, y, height]) => head.above(atFace(x, y), height))),
    facing: facingOfDraped,
    width: 0.026,
    thickness: 0.01,
    segments: 14,
    shape: fine,
    root: 0.9,
    shade: 0.82,
  });
  for (const side of [-1, 1]) {
    for (const layer of layers) layLayer(side, layer);
  }
  layShortNape(strands, head);
}
