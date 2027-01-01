import { cut, smin } from "../../build/geometry/blend.ts";
import { Frame, inFrame } from "../../build/geometry/frame.ts";
import { box, capsule, disc, discY, sphere, strip } from "../../build/geometry/solids.ts";
import type { Piece, Shape } from "../../build/model-description.ts";
import { buckle } from "../paint.ts";
import { beltPlaces, type PlaceOnBelt } from "./belt-places.ts";
import { BELT } from "./figure.ts";
import type { Figure } from "./kinds.ts";
import {
  AROUND_BELT,
  BAGS,
  BUCKLES,
  BUTTONS,
  paintHide,
  paintSteel,
  plate,
  TOOLS,
} from "./kit-pieces.ts";
import { nearest } from "./nearest.ts";
import { flap, inEach, type PouchSize, pouch } from "./pouches.ts";

const { abs, max, PI } = Math;

const bagSize: PouchSize = [0.082, 0.092, 0.05];
const smallBagSize: PouchSize = [0.05, 0.07, 0.036];

/** Рожковый ключ головой вверх. Середина рукояти в начале координат. */
function wrench(): Shape {
  const handle = box([0, -0.02, 0], [0.0145, 0.13, 0.007], 0.004);
  const head = disc([0, 0.125, 0], 0.04, 0.0095, 0.004);
  const mouth = box([0, 0.152, 0], [0.0165, 0.034, 0.04], 0.003);
  const end = disc([0, -0.155, 0], 0.026, 0.0095, 0.004);
  const hole = disc([0, -0.155, 0], 0.013, 0.04, 0.001);
  return (x, y, z) => {
    const whole = smin(handle(x, y, z), head(x, y, z), 0.014);
    // Зев повёрнут к рукояти наискосок.
    const toMouth = mouth(x * 0.94 + y * 0.34 - 0.04, y * 0.94 - x * 0.34, z);
    return Math.min(cut(whole, toMouth, 0.003), cut(end(x, y, z), hole(x, y, z), 0.003));
  };
}

/** Три латунные трубки разной высоты. */
const pipes = nearest(
  ...[-0.036, 0, 0.036].flatMap((aside, index) => {
    const lift = 0.018 * (index % 2);
    return [
      capsule([aside, -0.055 - 0.008 * index, 0], [aside * 1.15, 0.07 + lift, 0], 0.0155),
      discY([aside * 1.15, 0.062 + lift, 0], 0.0195, 0.01, 0.003),
    ];
  }),
);

/** Большая сумка с ремешком посередине. */
function bigBag(): Shape {
  const body = box([0, 0, 0], bagSize, 0.022);
  const strap = strip(0.013, 0.006, 0.004);
  const loop = box([0.045, 0.115, -0.05], [0.014, 0.055, 0.012], 0.005);
  return nearest(
    pouch(bagSize, 0.1),
    flap(bagSize, 0.1),
    (x, y, z) => strap(body(x, y, z), max(abs(x) - 0.017, -0.045 - y)),
    (x, y, z) => loop(abs(x), y, z),
  );
}

/** Застёжка, заклёпки и кольцо на большой сумке. */
function bigBagMetal(): Shape {
  const clasp = buckle(0.02, 0.026, 0.0065);
  const rivet = sphere([0.062, 0.028, 0.06], 0.009);
  const eyelet = disc([-0.03, -0.118, 0], 0.026, 0.012, 0.004);
  const hole = disc([-0.03, -0.118, 0], 0.011, 0.05, 0.002);
  return nearest(
    (x, y, z) => clasp(y + 0.012, x, z - 0.062),
    (x, y, z) => rivet(abs(x), y, z),
    (x, y, z) => cut(eyelet(x, y, z), hole(x, y, z), 0.003),
  );
}

/** Кожаная петля, в которой висит ключ. */
function wrenchLoop(): Shape {
  const upper = box([0, 0, 0.03], [0.022, 0.05, 0.012], 0.01);
  const upperBand = strip(0.006, 0.008, 0.005);
  const lower = box([0, -0.12, 0.03], [0.019, 0.05, 0.01], 0.01);
  const lowerBand = strip(0.004, 0.006, 0.005);
  return nearest(
    (x, y, z) => upperBand(upper(x, y, z), abs(y) - 0.036),
    (x, y, z) => lowerBand(lower(x, y, z), abs(y + 0.125) - 0.028),
  );
}

/** Кожаный держатель трубок. */
function pipeHolder(): Shape {
  const body = box([0, 0, 0], [0.05, 0.09, 0.0165], 0.015);
  const band = strip(0.004, 0.0075, 0.005);
  return (x, y, z) => band(body(x, y, z), abs(y + 0.01) - 0.028);
}

/** Маленькая сумка сзади. */
const smallBag = nearest(
  pouch(smallBagSize, 0.1),
  flap(smallBagSize, 0.15),
  box([0, 0.09, -0.036], [0.018, 0.05, 0.012], 0.005),
);

/** Места вещей, которые висят на ремне. */
function hangingPlaces(at: PlaceOnBelt) {
  return {
    loop: at(0.8, BELT, 0.01),
    bag: at(-1.32, 0.775, 0.066),
    holder: at(1.42, 0.86, 0.045),
    small: at(2.05, 0.8, 0.045),
  };
}

type HangingPlaces = ReturnType<typeof hangingPlaces>;

function buckles(at: PlaceOnBelt): Piece {
  const onBelt = (...angles: number[]) => angles.map((angle) => at(angle, BELT));
  return {
    ...BUCKLES,
    ...AROUND_BELT,
    shape: nearest(
      inFrame(at(0.02, BELT), buckle(0.062, 0.056, 0.0105)),
      inEach(onBelt(-0.55, 0.38, 1.25), sphere([0, 0, 0.004], 0.0135)),
      inEach(onBelt(2.4, -2.4), box([0, 0, 0.005], [0.026, 0.046, 0.008], 0.004)),
      inFrame(at(PI, BELT), plate(0.036)),
    ),
    triangleCount: 1300,
  };
}

const bags = ({ bag, small, loop, holder }: HangingPlaces): Piece => ({
  ...BAGS,
  ...AROUND_BELT,
  shape: nearest(
    inFrame(bag, bigBag()),
    inFrame(small, smallBag),
    inFrame(loop, wrenchLoop()),
    inFrame(holder, pipeHolder()),
  ),
  triangleCount: 2600,
  paintSpot: paintHide("#6d4029"),
});

function buttons({ bag, small, loop, holder }: HangingPlaces): Piece {
  const loopStud = sphere([0.0215, 0, 0.045], 0.0075);
  return {
    ...BUTTONS,
    ...AROUND_BELT,
    shape: nearest(
      inFrame(bag, bigBagMetal()),
      inFrame(small, sphere([0, 0.02, 0.047], 0.011)),
      inFrame(loop, (x, y, z) => loopStud(abs(x), y, z)),
      inFrame(holder, pipes),
    ),
    step: 0.0052,
    triangleCount: 1900,
    detail: 1.2,
  };
}

/** Стержень, который торчит из большой сумки. */
const rodInBag = (x: number, radius: number) =>
  capsule([x, 0.06, -0.03], [x * 1.1, 0.142, -0.034], radius);

function tools({ loop, bag }: HangingPlaces): Piece {
  const key = new Frame(loop.out(0, -0.015, 0.034), loop.direct(0, 0, 1), loop.direct(0.06, 1, 0));
  return {
    ...TOOLS,
    min: [-0.5, 0.68, -0.2],
    max: [0.45, 1.1, 0.45],
    shape: nearest(
      inFrame(key, wrench()),
      inFrame(bag, nearest(rodInBag(-0.05, 0.012), rodInBag(0.004, 0.014))),
    ),
    step: 0.0048,
    triangleCount: 1200,
    detail: 1.2,
    paintSpot: paintSteel,
  };
}

/** Ремень гнома с синей бородой: пряжка посередине, ключ в петле, латунные трубки и большая сумка. */
export function jollyKit(figure: Figure): Piece[] {
  const at = beltPlaces(figure);
  const places = hangingPlaces(at);
  return [buckles(at), bags(places), buttons(places), tools(places)];
}
