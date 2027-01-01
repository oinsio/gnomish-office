import { smax, smin } from "../../build/geometry/blend.ts";
import { Frame, inFrame } from "../../build/geometry/frame.ts";
import { step } from "../../build/geometry/numbers.ts";
import { capsule, ellipsoid, sphere, tube } from "../../build/geometry/solids.ts";
import { unit } from "../../build/geometry/vectors.ts";
import type { Piece, Shape, Vector } from "../../build/model-description.ts";
import type { BeardShape, GnomeKind } from "./kinds.ts";
import { NECK } from "./knots.ts";
import { nearest } from "./nearest.ts";

const { abs, atan2, max } = Math;

/** Кольцо седой бороды: середина, ось и радиус. Ниже кольца висит хвостик. */
export const RING = {
  at: [0, NECK - 0.222, 0.322] as Vector,
  axis: unit([0, 1, -0.32]),
  radius: 0.039,
};

/** Где у бороды верхний край, если идти от подбородка (0) к уху (около 1.5). */
export const upperEdge = {
  tied: (angle: number) =>
    NECK - 0.045 + 0.1 * step(0.28, 0.75, angle) + 0.13 * step(0.85, 1.5, angle),
  short: (angle: number) =>
    NECK -
    0.062 +
    0.08 * step(0.38, 0.72, angle) +
    0.1 * step(0.65, 1.05, angle) +
    0.1 * step(1, 1.3, angle) +
    0.17 * step(1.25, 1.5, angle),
};

/** Борода без прядей: на ней растут пряди, и она не даёт увидеть сквозь них кожу. */
export type BeardBase = {
  shape: Shape;
  /** Часть модели: бороду ведут те же кости, что и пряди, а голову только голова. */
  node: "Beard" | "Head";
  /** Нижний край. */
  low: number;
  /** Её краски: в ямках и на гребнях. */
  tones: [string, string];
  /** Кольцо, в которое борода собрана. */
  ring?: Omit<Piece, "name" | "node" | "paintSpot">;
};

const sideburn = capsule([0.262, NECK + 0.2, 0.02], [0.17, NECK, 0.12], 0.055, 0.085);

/** Широкая борода деда. */
function wide(): BeardBase {
  const body = ellipsoid([0, NECK, 0.16], [0.225, 0.165, 0.16]);
  const mouth = sphere([0, NECK + 0.085, 0.37], 0.075);
  return {
    shape: (x, y, z) =>
      smax(smin(body(x, y, z), sideburn(abs(x), y, z), 0.08), -mouth(x, y, z), 0.03),
    node: "Beard",
    low: NECK - 0.22,
    tones: ["#c9ccd8", "#8f97b0"],
  };
}

/** Латунная труба с двумя ободками, через которую продеты пряди. */
function beardRing(): NonNullable<BeardBase["ring"]> {
  const { at, axis, radius } = RING;
  const [x, y, z] = at;
  const body = nearest(
    tube([0, 0, 0], radius, [0.006, 0.034], 0.003),
    tube([0, 0, 0.028], radius + 0.005, [0.0095, 0.0095], 0.004),
    tube([0, 0, -0.028], radius + 0.005, [0.0095, 0.0095], 0.004),
  );
  return {
    shape: inFrame(new Frame(at, axis, [0, 0, 1]), body),
    min: [x - 0.075, y - 0.075, z - 0.075],
    max: [x + 0.075, y + 0.075, z + 0.075],
    step: 0.0042,
    triangleCount: 700,
    detail: 1.5,
    probe: 0.0008,
  };
}

/** Седая борода, собранная в кольцо. */
function tied({ hair, beardHair = hair }: GnomeKind): BeardBase {
  const body = ellipsoid([0, NECK - 0.005, 0.16], [0.22, 0.155, 0.155]);
  const wedge = capsule([0, NECK - 0.07, 0.19], RING.at, 0.125, 0.018);
  const mouth = ellipsoid([0, NECK + 0.032, 0.38], [0.108, 0.072, 0.12]);
  return {
    shape: (x, y, z) => {
      const cheeks = smin(body(x, y, z), sideburn(abs(x), y, z), 0.08);
      return smax(smin(cheeks, wedge(x, y, z), 0.07), -mouth(x, y, z), 0.03);
    },
    node: "Beard",
    low: NECK - 0.25,
    tones: [beardHair[1] as string, beardHair[0] as string],
    ring: beardRing(),
  };
}

/** Короткая борода: она облегает челюсть и впереди сходится клином. */
function short({ hair }: GnomeKind, skull: Shape): BeardBase {
  const wedge = capsule([0, NECK - 0.07, 0.2], [0, NECK - 0.165, 0.262], 0.062, 0.02);
  const jaw = capsule([0.03, NECK - 0.1, 0.2], [0.2, NECK - 0.01, 0.11], 0.055, 0.055);
  return {
    shape: (x, y, z) => {
      const aside = abs(x);
      const angle = atan2(aside, max(z, 0.001));
      const chin = smin(skull(x, y, z) - 0.016, wedge(x, y, z), 0.06);
      const whole = smin(chin, jaw(aside, y, z), 0.05);
      return smax(smax(whole, (y - upperEdge.short(angle)) * 0.8, 0.02), -(z + 0.035), 0.02);
    },
    node: "Head",
    low: NECK - 0.2,
    tones: [hair[1] as string, hair[0] as string],
  };
}

/** Борода каждого вида. `skull` это череп гнома, на котором она растёт. */
export const beard: Record<BeardShape, (gnome: GnomeKind, skull: Shape) => BeardBase> = {
  wide,
  tied,
  short,
};
