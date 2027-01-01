import { step } from "../../build/geometry/numbers.ts";
import type { Vector } from "../../build/model-description.ts";
import type { EarMeasures } from "./ear.ts";
import type { EyeMeasures } from "./eye-opening.ts";
import { type GnomeKind, type GnomeName, KINDS, LOOK, type Look } from "./kinds.ts";
import { NECK } from "./knots.ts";
import type { LipMeasures } from "./lips.ts";

const { exp } = Math;

/** Шар на голове: место и радиус. */
type Ball = [x: number, y: number, radius: number];

/** Мерки головы. Высота везде отсчитана от шеи, кроме глаз. */
export type HeadMeasures = {
  /** Половины сторон черепной коробки. */
  cranium: Vector;
  jaw: { height: number; size: Vector };
  /** Высота подбородка, его вынос вперёд и радиус, а ещё насколько плавно он переходит в челюсть. */
  chin: [height: number, forward: number, radius: number];
  chinSoftness: number;
  cheek: Ball;
  /** Угол челюсти, если он заметен. */
  jowl?: Ball;
  nose: {
    radius: number;
    bridge: { from: Vector; to: Vector; radius: number; endRadius: number };
    wings: Ball;
  };
  ear: EarMeasures;
  neckRadius: number;
  /** Высота губ, изгиб улыбки и половина её ширины. */
  mouth: [height: number, bend: number, half: number];
  /** На какой высоте искать поверхность губ. */
  lipLevel: number;
  lips: LipMeasures;
  eye: EyeMeasures;
  /** Где надо лбом начинаются волосы. */
  hairStart: (aside: number) => number;
};

/** Есть ли у гнома лицо гномки, и какое оно. */
export function lookOf(gnome: GnomeKind, name: GnomeName): Look | undefined {
  return (gnome.like ?? name) === "girl" ? { ...LOOK, ...gnome.look } : undefined;
}

function ladyMeasures(gnome: GnomeKind, look: Look): HeadMeasures {
  const { nose: radius, jaw, mouth } = gnome;
  const { chin, cheek, jowl, bridge, wings, lips, eye } = look;
  const [, chinFold] = lips.h;
  return {
    cranium: [0.322, 0.31, 0.325],
    jaw: { height: 0.168, size: [jaw, 0.182, 0.245] },
    chin,
    chinSoftness: 0.14,
    cheek,
    ...(jowl && { jowl }),
    nose: {
      radius,
      bridge: {
        from: [0, 0.165, 0.3],
        to: [0, 0.27, 0.262],
        radius: radius * bridge,
        endRadius: radius * (bridge - 0.15),
      },
      wings: [radius * wings[0], 0.139, radius * wings[1]],
    },
    ear: { length: 0.41, rim: 0.128, hollow: 0.098 },
    neckRadius: 0.085,
    mouth: mouth ?? [0.054, 6.2, 0.07],
    lipLevel: mouth ? mouth[0] : 0.05,
    lips: {
      reach: 0.17,
      // Верхняя губа тоньше нижней, а уголки рта утоплены, поэтому улыбка видна и без краски.
      upper: { height: lips.up[1], size: lips.up },
      lower: { height: -lips.low[1] - 0.001, size: lips.low },
      line: { depth: 0.0055, width: 0.00002 },
      corners: { depth: 0.003, width: 0.00016 },
      chinFold: {
        depth: 0.0025,
        width: 0.0005,
        height: 0.00016,
        above: (y) => y + chinFold + 0.014,
      },
    },
    eye: { x: 0.145, y: NECK + 0.243, r: 0.118, yaw: 0.23, out: 0.012, ...eye },
    hairStart: (aside) => NECK + 0.53 - 0.9 * aside * aside + 0.06 * exp((-aside * aside) / 0.002),
  };
}

/** Чем лица гномов отличаются друг от друга. */
type ManFace = Pick<HeadMeasures, "chin" | "cheek" | "eye">;

const usualCheek: Ball = [0.15, 0.14, 0.102];
const elderEye: EyeMeasures = {
  x: 0.15,
  y: NECK + 0.246,
  r: 0.11,
  yaw: 0.23,
  w: 0.077,
  up: 0.031,
  low: 0.043,
  tilt: -0.006,
  out: 0.008,
};

const manFaces: Partial<Record<GnomeName, ManFace>> = {
  boy: {
    chin: [0.022, 0.2, 0.07],
    cheek: usualCheek,
    eye: {
      x: 0.148,
      y: NECK + 0.246,
      r: 0.115,
      yaw: 0.23,
      w: 0.082,
      up: 0.044,
      low: 0.051,
      tilt: 0.004,
      out: 0.01,
    },
  },
  elder: { chin: [0.03, 0.2, 0.078], cheek: usualCheek, eye: elderEye },
  sage: { chin: [0.014, 0.2, 0.078], cheek: usualCheek, eye: elderEye },
  jolly: {
    chin: [-0.028, 0.192, 0.082],
    cheek: [0.15, 0.152, 0.107],
    eye: {
      x: 0.15,
      y: NECK + 0.25,
      r: 0.119,
      yaw: 0.23,
      w: 0.088,
      up: 0.046,
      low: 0.037,
      tilt: 0.002,
      out: 0.012,
    },
  },
};

const manLips: LipMeasures = {
  reach: 0.2,
  upper: { height: 0.008, size: [0.05, 0.008, 0.022] },
  lower: { height: -0.0135, size: [0.042, 0.012, 0.026] },
  line: { depth: 0.006, width: 0.000022 },
  corners: { depth: 0.0035, width: 0.0002 },
  chinFold: { depth: 0.003, width: 0.0007, height: 0.0002, above: (y) => y + 0.042 },
};

const manHairStart = (aside: number) =>
  NECK + 0.5 + 0.055 * step(0.02, 0.14, aside) - 0.03 * step(0, 0.03, 0.03 - aside);
/** У седого гнома высокие залысины. */
const sageHairStart = (aside: number) =>
  NECK + 0.52 + 0.085 * step(0.015, 0.13, aside) - 0.1 * step(0.17, 0.27, aside);

function manMeasures(gnome: GnomeKind, name: GnomeName): HeadMeasures {
  const { nose: radius, jaw, mouth } = gnome;
  const face = manFaces[name];
  if (!face) throw new Error(`у гнома ${name} нет мерок лица в head-measures.ts`);
  return {
    ...face,
    cranium: [0.335, 0.31, 0.325],
    jaw: { height: 0.165, size: [jaw, 0.195, 0.25] },
    chinSoftness: 0.12,
    nose: {
      radius,
      bridge: {
        from: [0, 0.17, 0.32],
        to: [0, 0.3, 0.295],
        radius: radius * 0.62,
        endRadius: radius * 0.5,
      },
      wings: [radius * 0.82, 0.135, radius * 0.55],
    },
    ear: { length: 0.4, rim: 0.118, hollow: 0.09 },
    neckRadius: 0.1,
    mouth: mouth ?? [0.043, 4.4, 0.098],
    lipLevel: mouth ? mouth[0] : 0.05,
    lips: manLips,
    hairStart: name === "sage" ? sageHairStart : manHairStart,
  };
}

/** Мерки головы гнома. */
export function headMeasures(name: GnomeName): HeadMeasures {
  const gnome = KINDS[name];
  const look = lookOf(gnome, name);
  return look ? ladyMeasures(gnome, look) : manMeasures(gnome, name);
}
