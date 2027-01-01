// Тубус арбитра: светлая кожаная труба со свитками. Она висит за спиной на перевязи через левое плечо. Вылеплен на фигуре зелёного гнома и подогнан по остальным.
import { cut } from "../../build/geometry/blend.ts";
import { Frame, inFrame, landOn } from "../../build/geometry/frame.ts";
import { step } from "../../build/geometry/numbers.ts";
import { box, discY, sphere, strip, tube, withinShare } from "../../build/geometry/solids.ts";
import { unit } from "../../build/geometry/vectors.ts";
import type { Paint, Piece, Shape, Spot, Vector } from "../../build/model-description.ts";
import { fitting, torso } from "../gnomes/figure.ts";
import { KINDS } from "../gnomes/kinds.ts";
import { nearest } from "../gnomes/nearest.ts";
import {
  brass,
  buckle,
  leather,
  over,
  type Palette,
  paintBrass,
  put,
  rgb,
  stitch,
  THREAD,
} from "../paint.ts";
import { darkenLeather } from "./color-tones.ts";
import { fitFrom, onEveryFigure, type WornPiece, wornLimit } from "./worn-piece.ts";

const { abs, atan2, cos, min, PI, sin, sqrt } = Math;

const Hide: Palette = [rgb("#ad7a46"), rgb("#cf9a5e"), rgb("#8a5c32")];
const Seam = rgb("#f0d3a0");
const Seal = rgb("#a3341f");
const Paper = rgb("#ecd8a8");
const Ink = rgb("#8a5c2c");
const strapLeather = darkenLeather(0.9);

/** Перевязь идёт от левого плеча к правому боку: через какие точки и чему равна половина её ширины. */
const shoulderPoint = [0.15, 1.335] as const;
const sidePoint = [-0.225, 0.985] as const;
const strapWidth = 0.0225;
/** Как высоко над телом лежит перевязь. */
const strapHeight = 0.03;
const strapWay = unit([shoulderPoint[0] - sidePoint[0], shoulderPoint[1] - sidePoint[1], 0]);

/** Труба: радиус, половина длины, наклон к левому плечу и где на спине её середина. */
const radius = 0.07;
const half = 0.215;
const lean: Vector = [0.6, 0.8, 0];
const middle = [0.02, 1.2] as const;

/** Свитки в трубе: место, толщина и насколько каждый торчит. */
const rolls = [
  { x: -0.022, z: 0.016, thickness: 0.029, out: 0.105 },
  { x: 0.026, z: -0.01, thickness: 0.026, out: 0.07 },
  { x: -0.006, z: -0.034, thickness: 0.021, out: 0.045 },
];
type Roll = (typeof rolls)[number];

const acrossStrap = (x: number, y: number) =>
  (shoulderPoint[0] - x) * strapWay[1] - (shoulderPoint[1] - y) * strapWay[0];
const alongStrap = (x: number, y: number) => x * strapWay[0] + y * strapWay[1];
const toStrapEdge = (x: number, y: number) => abs(acrossStrap(x, y)) - strapWidth;
const strapStitch = (x: number, y: number, z: number) =>
  stitch(toStrapEdge(x, y) + 0.007, alongStrap(x, y) + z);

/** Труба с углублением под крышку. */
function pipe(): Shape {
  const body = discY([0, 0, 0], radius, half, 0.008);
  const mouth = discY([0, half, 0], radius - 0.011, 0.09, 0.004);
  return (x, y, z) => cut(body(x, y, z), mouth(x, y, z), 0.003);
}

/** Латунь на трубе: дно, два кольца и два ряда по восемь заклёпок. */
function caps(): Shape {
  const bottom = discY([0, -half + 0.022, 0], radius + 0.009, 0.036, 0.012);
  const topRing = tube([0, 0, half - 0.016], radius + 0.001, [0.0085, 0.021], 0.005);
  const middleRing = tube([0, 0, -0.03], radius + 0.001, [0.006, 0.014], 0.004);
  const studs = nearest(
    ...[half - 0.016, -half + 0.03].map((y) => sphere([0, y, radius + 0.009], 0.0085)),
  );
  return (x, y, z) => {
    const angle = withinShare(atan2(x, z), PI / 4);
    const aside = sqrt(x * x + z * z);
    return min(
      bottom(x, y, z),
      topRing(x, z, y),
      middleRing(x, z, y),
      studs(aside * sin(angle), y, aside * cos(angle)),
    );
  };
}

const paperRolls = (): Shape =>
  nearest(
    ...rolls.map(({ x, z, thickness, out }) =>
      discY([x, half - 0.03 + out / 2, z], thickness, 0.03 + out / 2, 0.004),
    ),
  );

/** Как далеко точка от середины свитка в долях его толщины. */
const shareOfRoll = ({ x, z, thickness }: Roll, px: number, pz: number) =>
  sqrt((px - x) ** 2 + (pz - z) ** 2) / thickness;

/** Бумага: снаружи лента с печатью, а на торце видно, как она скручена. */
function paintPaper(paint: Paint, { X, Y, Z }: Frame) {
  const toRoll = (roll: Roll) => shareOfRoll(roll, X, Z);
  const roll = rolls.toSorted((a, b) => toRoll(a) - toRoll(b))[0] as Roll;
  const top = half + roll.out - 0.006;
  put(paint, Paper);
  paint.rough = 0.9;
  paint.metal = 0;
  if (Y > top) {
    const turn = atan2(X - roll.x, Z - roll.z);
    over(paint, Ink, step(0.3, 0.75, sin(toRoll(roll) * 21 + turn)) * 0.7);
  } else over(paint, Seal, step(0.0105, 0.0085, abs(Y - top + 0.03)));
}

/** Место трубы за спиной: она висит на перевязи и не касается тела. */
function placeTube(body: Shape): Frame {
  const back = landOn(body, [...middle, -0.8], [0, 0, 1]);
  return new Frame(back.out(0, 0, strapHeight + 0.013 + radius), [0, 0, -1], lean);
}

type Wearing = Omit<Piece, "node">;

function strapPieces(body: Shape): (Wearing & { rigid?: boolean })[] {
  const band = strip(strapHeight, 0.0085, 0.005);
  const strap: Shape = (x, y, z) => band(body(x, y, z), toStrapEdge(x, y));
  const clasp = landOn(strap, [-0.03, 1.167, 0.8], [0, 0, -1], strapWay);
  const plate = buckle(0.034, 0.032);
  const loop = box([0, 0.075, 0.004], [0.027, 0.007, 0.007], 0.003);
  return [
    {
      name: "перевязь",
      curvy: fitting(torso, KINDS.girl),
      shape: strap,
      relief: (x, y, z) => strap(x, y, z) - 0.0015 * strapStitch(x, y, z),
      min: [-0.32, 0.9, -0.34],
      max: [0.28, 1.46, 0.34],
      step: 0.0075,
      triangleCount: 1900,
      detail: 0.85,
      paintSpot: (spot, paint) => {
        leather(paint, spot, strapLeather);
        over(paint, THREAD, strapStitch(spot.x, spot.y, spot.z) * 0.75);
      },
    },
    {
      name: "пряжка перевязи",
      rigid: true,
      // Пряжка лежит вдоль перевязи, поэтому ширина и высота у неё поменяны местами.
      shape: inFrame(clasp, (x, y, z) => min(plate(y, x, z), loop(x, y, z))),
      min: [-0.13, 1.07, 0.1],
      max: [0.13, 1.32, 0.36],
      step: 0.0052,
      triangleCount: 520,
      detail: 1.3,
      probe: 0.0008,
      paintSpot: paintBrass,
    },
  ];
}

function tubePiece(body: Shape): Wearing & { rigid: boolean } {
  const place = placeTube(body);
  const [hide, metal, paper] = [pipe(), caps(), paperRolls()].map((shape) =>
    inFrame(place, shape),
  ) as [Shape, Shape, Shape];

  function paintTube(spot: Spot, paint: Paint) {
    const { x, y, z } = spot;
    const [toHide, toMetal, toPaper] = [hide(x, y, z), metal(x, y, z), paper(x, y, z)];
    const local = place.at(x, y, z);
    if (toMetal <= min(toHide, toPaper)) brass(paint, spot);
    else if (toHide < toPaper) {
      leather(paint, spot, Hide);
      const aroundTube = atan2(local.X, -local.Z) * radius;
      over(paint, Seam, stitch(-abs(aroundTube) - 0.004, local.Y) * 0.8);
    } else paintPaper(paint, local);
  }

  return {
    name: "тубус",
    rigid: true,
    shape: (x, y, z) => min(hide(x, y, z), metal(x, y, z), paper(x, y, z)),
    min: [-0.25, 0.92, -0.46],
    max: [0.32, 1.56, -0.14],
    step: 0.0062,
    triangleCount: 3000,
    detail: 1.1,
    probe: 0.0008,
    paintSpot: paintTube,
  };
}

/** Тубус с перевязью, подогнанный по каждой фигуре. */
export function tubes(): WornPiece[] {
  const body = torso(KINDS.boy);
  const node = "Back-tube";
  return [...strapPieces(body), tubePiece(body)].map((piece) => ({
    ...piece,
    node,
    set: "back-tube",
    bendLimit: wornLimit,
    keep: true,
    put: onEveryFigure(node, fitFrom(torso)),
  }));
}
