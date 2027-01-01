import { cut } from "../../build/geometry/blend.ts";
import { type Frame, inFrame } from "../../build/geometry/frame.ts";
import { step } from "../../build/geometry/numbers.ts";
import { box, capsule, discY, sphere, tube } from "../../build/geometry/solids.ts";
import type { Paint, Piece, Shape, Spot } from "../../build/model-description.ts";
import { brass, over, put, rgb, steel } from "../paint.ts";
import { beltPlaces } from "./belt-places.ts";
import { BELT } from "./figure.ts";
import type { Figure } from "./kinds.ts";
import { AROUND_BELT, BAGS, BUCKLES, BUTTONS, paintHide, plate, TOOLS } from "./kit-pieces.ts";
import { nearest } from "./nearest.ts";
import { flap, inEach, type PouchSize, pouch } from "./pouches.ts";

const { abs, PI } = Math;

const glassBlue = rgb("#7fc4d8");
const glassShine = rgb("#e9fbff");
const tarnish = rgb("#565c68");
/** Ближе этого стакан и стержень считаем одним местом. */
const sameSpot = 1e-6;

const packSize: PouchSize = [0.044, 0.072, 0.034];

/** Труба с осью Y. */
function hoop(y: number, half: number): Shape {
  const lying = tube([0, 0, y], 0.051, [0.0065, half], 0.004);
  return (px, py, pz) => lying(px, pz, py);
}

/** Стержень в стакане: он чуть расходится кверху. */
const rod = (x: number, z: number, [radius, height]: [number, number]) =>
  capsule([x, 0, z], [x * 1.25, height, z * 1.25], radius);

/** Стальной стакан со стержнями. */
function steelCup(place: Frame) {
  const outside = discY([0, -0.01, 0], 0.05, 0.085, 0.006);
  const inside = discY([0, 0.09, 0], 0.041, 0.06, 0.004);
  return {
    tin: inFrame(place, (x, y, z) => cut(outside(x, y, z), inside(x, y, z), 0.003)),
    hoops: inFrame(
      place,
      nearest(
        hoop(0.062, 0.016),
        hoop(-0.08, 0.018),
        box([0, 0.1, -0.056], [0.014, 0.05, 0.007], 0.004),
        sphere([0, 0.062, 0.058], 0.009),
      ),
    ),
    rods: inFrame(
      place,
      nearest(
        rod(-0.022, 0.012, [0.017, 0.155]),
        rod(0.02, 0.018, [0.0155, 0.175]),
        rod(0.002, -0.022, [0.014, 0.14]),
      ),
    ),
  };
}

/** Стеклянная трубка в латунной оправе. */
function glassVial(place: Frame) {
  const post = box([0.0225, 0, 0], [0.0042, 0.06, 0.0042], 0.002);
  const holder = nearest(
    discY([0, 0.066, 0], 0.0265, 0.021, 0.005),
    discY([0, -0.066, 0], 0.0285, 0.027, 0.005),
    discY([0, 0.093, 0], 0.0135, 0.012, 0.004),
    (x, y, z) => post(abs(x), y, z),
    sphere([0, -0.066, 0.028], 0.0085),
  );
  return {
    holder: inFrame(place, holder),
    glass: inFrame(place, discY([0, 0, 0], 0.0185, 0.062, 0.006)),
  };
}

function paintGlass(paint: Paint, { normal }: Spot) {
  put(paint, glassBlue);
  over(paint, glassShine, step(0.4, 0.9, normal[1] * 0.3 + normal[2] * 0.5 + 0.4) * 0.5);
  paint.metal = 0;
  paint.rough = 0.1;
}

function paintTin(paint: Paint, spot: Spot) {
  steel(paint, spot);
  over(paint, tarnish, 0.45);
}

function tools(cupPlace: Frame, vialPlace: Frame): Piece {
  const { tin, hoops, rods } = steelCup(cupPlace);
  const { holder, glass } = glassVial(vialPlace);
  const metal = nearest(tin, hoops, rods, holder);
  return {
    ...TOOLS,
    min: [-0.5, 0.68, -0.1],
    max: [0.05, 1.02, 0.45],
    shape: nearest(metal, glass),
    step: 0.0048,
    triangleCount: 2600,
    detail: 1.35,
    probe: 0.0008,
    paintSpot: (spot, paint) => {
      const { x, y, z } = spot;
      const toMetal = metal(x, y, z);
      if (glass(x, y, z) < toMetal) paintGlass(paint, spot);
      else if (tin(x, y, z) <= toMetal + sameSpot) paintTin(paint, spot);
      else brass(paint, spot);
    },
  };
}

/** Ремень седого гнома: стальной стакан со стержнями, стеклянная трубка и небольшие подсумки. */
export function sageKit(figure: Figure): Piece[] {
  const at = beltPlaces(figure);
  const clamps = [0.36, -0.86, 1.05, 2.4, -2.4].map((angle) => at(angle, BELT));
  const cup = at(-1.02, 0.8, 0.075);
  const vial = at(-0.6, 0.8, 0.04);
  const packs = [at(1.2, 0.8, 0.05), at(1.78, 0.8, 0.045), at(-1.75, 0.8, 0.045)];

  const clasp = nearest(
    box([0, 0, 0.006], [0.021, 0.05, 0.0085], 0.004),
    sphere([0, 0.028, 0.013], 0.0075),
    sphere([0, -0.028, 0.013], 0.0075),
  );
  const pack = nearest(
    pouch(packSize, 0.1),
    flap(packSize, 0.15),
    box([0, 0.09, -0.036], [0.018, 0.05, 0.012], 0.005),
  );
  const packMetal = nearest(
    sphere([0, 0.022, 0.045], 0.011),
    box([0, -0.062, 0], [0.046, 0.011, 0.036], 0.004),
  );
  return [
    {
      ...BUCKLES,
      ...AROUND_BELT,
      shape: nearest(
        inFrame(at(-0.42, BELT), plate(0.047)),
        inEach(clamps, clasp),
        inFrame(at(PI, BELT), plate(0.036)),
      ),
      triangleCount: 1500,
    },
    {
      ...BAGS,
      ...AROUND_BELT,
      shape: nearest(
        inEach(packs, pack),
        inFrame(vial, box([0, 0.105, -0.03], [0.013, 0.035, 0.009], 0.004)),
      ),
      triangleCount: 1700,
      paintSpot: paintHide("#6d4029"),
    },
    {
      ...BUTTONS,
      ...AROUND_BELT,
      shape: inEach(packs, packMetal),
      step: 0.0055,
      triangleCount: 600,
      detail: 1.1,
    },
    tools(cup, vial),
  ];
}
