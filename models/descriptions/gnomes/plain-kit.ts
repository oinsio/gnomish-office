import { cut, smin } from "../../build/geometry/blend.ts";
import { Frame, inFrame, landOn } from "../../build/geometry/frame.ts";
import { box, capsule, disc, sphere } from "../../build/geometry/solids.ts";
import type { Piece, Shape } from "../../build/model-description.ts";
import { buckle, roundBuckle } from "../paint.ts";
import { BELT, belt } from "./figure.ts";
import type { Figure } from "./kinds.ts";
import { BAGS, BUCKLES, BUTTONS, paintHide, paintSteel, TOOLS } from "./kit-pieces.ts";
import { nearest } from "./nearest.ts";
import { flap, openPouch, type PouchSize, pouch, strapAround } from "./pouches.ts";

/** Что висит на ремне и где. Первая сумка висит сбоку впереди, вторая за ней, третья с другой стороны. */
type PlainKit = {
  /** С какой стороны две первые сумки: 1 слева и -1 справа. */
  side: 1 | -1;
  /** Пряжки впереди: место на ремне, если смотреть сверху, и тело. */
  buckles: [x: number, z: number, body: Shape][];
  first: Shape;
  second: Shape;
  /** Кнопки двух первых сумок: высота и вынос вперёд. */
  firstButton: [y: number, z: number];
  secondButton: [y: number, z: number];
  /** Висит ли ключ спереди на первой сумке или торчит из неё. */
  wrench: "on bag" | "in bag";
  /** Что ещё торчит из первой сумки и из второй. */
  besideWrench?: Shape;
  inSecond?: Shape;
};

const narrowing = 0.12;
const flapEnd = 0.25;

const open = (size: PouchSize) => openPouch(size, narrowing);
const closed = (size: PouchSize) => nearest(pouch(size, narrowing), flap(size, flapEnd));
const strapped = (size: PouchSize, strap: number) =>
  nearest(open(size), strapAround(pouch(size, narrowing), strap));

/** Бляшка с заклёпкой. */
const badge = nearest(
  box([0, 0, 0.006], [0.032, 0.044, 0.008], 0.004),
  sphere([0, 0, 0.015], 0.012),
);

export const plainKits = {
  boy: {
    side: 1,
    buckles: [
      [-0.05, 0.3, buckle(0.053, 0.052, 0.01)],
      [0.16, 0.27, buckle(0.047, 0.048, 0.01)],
    ],
    first: strapped([0.058, 0.088, 0.043], 0.055),
    second: strapped([0.05, 0.092, 0.042], 0.06),
    firstButton: [0.055, 0.052],
    secondButton: [0.06, 0.05],
    wrench: "in bag",
    inSecond: nearest(
      box([0, 0.02, 0], [0.024, 0.048, 0.013], 0.01),
      capsule([0, -0.12, 0], [0, -0.02, 0], 0.0095),
    ),
  },
  girl: {
    side: -1,
    buckles: [
      [0.06, 0.3, roundBuckle(0.043)],
      [-0.12, 0.25, badge],
    ],
    first: closed([0.062, 0.08, 0.043]),
    second: open([0.052, 0.092, 0.04]),
    firstButton: [0.03, 0.052],
    secondButton: [0.035, 0.05],
    wrench: "in bag",
    besideWrench: capsule([0.045, -0.06, 0], [0.05, 0.06, 0], 0.0095),
    inSecond: capsule([0, -0.06, 0], [0, 0.03, 0], 0.011),
  },
  elder: {
    side: 1,
    buckles: [
      [0, 0.3, buckle(0.053, 0.052, 0.01)],
      [-0.27, 0.25, badge],
    ],
    first: open([0.05, 0.075, 0.04]),
    second: closed([0.068, 0.088, 0.048]),
    firstButton: [0.03, 0.052],
    secondButton: [0.035, 0.06],
    wrench: "on bag",
  },
} satisfies Record<string, PlainKit>;

/** Гаечный ключ головой вверх. */
function wrench(): Shape {
  const handle = box([0, 0, 0], [0.0115, 0.11, 0.0055], 0.003);
  const head = disc([0, 0.118, 0], 0.031, 0.0075, 0.003);
  const mouth = box([0.004, 0.14, 0], [0.0125, 0.026, 0.03], 0.002);
  const end = disc([0, -0.12, 0], 0.021, 0.0075, 0.003);
  const hole = disc([0, -0.12, 0], 0.01, 0.03, 0.001);
  return (x, y, z) => {
    const whole = smin(handle(x, y, z), head(x, y, z), 0.012);
    return Math.min(cut(whole, mouth(x, y, z), 0.003), cut(end(x, y, z), hole(x, y, z), 0.002));
  };
}

/** Где висят три сумки. */
function bagPlaces({ waist }: Figure, side: 1 | -1) {
  return {
    first: new Frame([side * (waist + 0.105), 0.79, 0.075], [side, 0.12, 0.42]),
    second: new Frame([side * (waist + 0.085), 0.8, -0.085], [side, 0.12, -0.5]),
    third: new Frame([-side * (waist + 0.075), 0.81, 0], [-side, 0.1, 0.1]),
  };
}

type BagPlaces = ReturnType<typeof bagPlaces>;

const bagBox: Pick<Piece, "min" | "max"> = { min: [-0.42, 0.66, -0.2], max: [0.42, 1.0, 0.2] };

function buckles(figure: Figure, kit: PlainKit): Piece {
  const around = belt(figure);
  const at = (x: number, z: number) => landOn(around, [x * 4, BELT, z * 4], [-x, 0, -z]);
  return {
    ...BUCKLES,
    shape: nearest(
      ...kit.buckles.map(([x, z, body]) => inFrame(at(x, z), body)),
      inFrame(at(0, -0.3), box([0, 0, 0.005], [0.035, 0.043, 0.008], 0.004)),
      inFrame(at(-0.3, -0.02), box([0, 0, 0.005], [0.026, 0.043, 0.008], 0.004)),
    ),
    min: [-0.42, 0.86, -0.36],
    max: [0.42, 1.02, 0.42],
    triangleCount: 1500,
  };
}

function bags({ first, second, third }: BagPlaces, kit: PlainKit): Piece {
  return {
    ...BAGS,
    ...bagBox,
    shape: nearest(
      inFrame(first, nearest(kit.first, box([0, 0.13, -0.032], [0.02, 0.06, 0.009], 0.005))),
      inFrame(second, nearest(kit.second, box([0, 0.13, -0.03], [0.02, 0.05, 0.009], 0.005))),
      inFrame(
        third,
        nearest(closed([0.05, 0.062, 0.034]), box([0, 0.1, -0.022], [0.02, 0.05, 0.009], 0.005)),
      ),
    ),
    triangleCount: 2900,
    paintSpot: paintHide("#7a4a30"),
  };
}

function buttons({ first, second, third }: BagPlaces, kit: PlainKit): Piece {
  return {
    ...BUTTONS,
    shape: nearest(
      inFrame(
        first,
        nearest(
          sphere([0, ...kit.firstButton], 0.013),
          box([0, -0.078, 0], [0.05, 0.012, 0.045], 0.004),
        ),
      ),
      inFrame(second, sphere([0, ...kit.secondButton], 0.013)),
      inFrame(third, sphere([0, 0.02, 0.046], 0.011)),
    ),
    ...bagBox,
    max: [0.42, 0.93, 0.2],
    step: 0.0055,
    triangleCount: 700,
    detail: 1.1,
  };
}

function tools({ first, second }: BagPlaces, kit: PlainKit): Piece {
  const wrenchPlace =
    kit.wrench === "on bag"
      ? new Frame(first.out(0.095, 0.015, 0.018), first.direct(0.2, 0, 1))
      : new Frame(first.out(-0.018, 0.105, 0), first.direct(0, 0.05, 1), first.direct(-0.16, 1, 0));
  const secondPlace = new Frame(
    second.out(0, 0.14, 0),
    second.direct(0, 0, 1),
    second.direct(0.1, 1, 0),
  );
  const shapes = [inFrame(wrenchPlace, wrench())];
  if (kit.besideWrench) shapes.push(inFrame(wrenchPlace, kit.besideWrench));
  if (kit.inSecond) shapes.push(inFrame(secondPlace, kit.inSecond));
  return {
    ...TOOLS,
    shape: nearest(...shapes),
    min: [-0.5, 0.62, -0.24],
    max: [0.5, 1.1, 0.22],
    step: 0.0052,
    triangleCount: 900,
    detail: 1.1,
    paintSpot: paintSteel,
  };
}

/** Пряжки, сумки и инструменты на ремне зелёного гнома, розовых гномок и деда. */
export function plainKit(figure: Figure, kit: PlainKit): Piece[] {
  const places = bagPlaces(figure, kit.side);
  return [buckles(figure, kit), bags(places, kit), buttons(places, kit), tools(places, kit)];
}
