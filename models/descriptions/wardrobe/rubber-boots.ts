// Высокие резиновые сапоги с жёлтыми ободом и подошвой.
import { smax, smin } from "../../build/geometry/blend.ts";
import { layeredNoise } from "../../build/geometry/noise.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { strip } from "../../build/geometry/solids.ts";
import type { Paint, Shape, Spot } from "../../build/model-description.ts";
import { crease } from "../gnomes/figure.ts";
import { over, put, rgb } from "../paint.ts";
import { type BootPiece, solePiece } from "./boot-piece.ts";
import { foot, fromLeg } from "./foot.ts";

const { abs, max, min } = Math;

const Rubber = { base: rgb("#17645f"), light: rgb("#7fd6c2"), dark: rgb("#062b2c") } as const;
const Mud = rgb("#5b4630");
const Yellow = rgb("#d8a13c");

/** Голенище кверху расширяется. */
const topRadius = (y: number) => mix(0.103, 0.146, step(0.17, 0.41, y));

// Голенище полое: у стройных гномов между ним и штанами остаётся зазор.
const topWall = strip(0, 0.009, 0.007);
const rimBand = strip(0.004, 0.011, 0.008);
const rimRadius = topRadius(0.418);

const plainBoot: Shape = (x, y, z) => {
  const toWall = fromLeg(x, z) - topRadius(y);
  const lower = smin(smax(foot(x, y, z), y - 0.27, 0.02), max(toWall, abs(y - 0.24) - 0.05), 0.05);
  return min(
    lower,
    topWall(toWall, max(y - 0.425, 0.2 - y)),
    rimBand(fromLeg(x, z) - rimRadius, abs(y - 0.417) - 0.015),
  );
};

/** Сапог со складками над щиколоткой. */
const creasedBoot: Shape = (x, y, z) =>
  plainBoot(x, y, z) -
  0.006 * crease(y * 1.5 - z * 0.3, x, z, 11) * step(0.15, 0.2, y) * step(0.33, 0.27, y);

function paintRubber(paint: Paint, { x, y, z, ridge, wideRidge }: Spot) {
  put(paint, Rubber.base);
  const blotch = layeredNoise(x * 7, y * 7, z * 7, 3);
  over(paint, Rubber.dark, clamp(-wideRidge * 1.1) * 0.6);
  over(paint, Rubber.dark, clamp(0.1 - blotch) * 0.35);
  over(paint, Rubber.light, clamp(wideRidge) * 0.35 + clamp(ridge) * 0.25);
  over(paint, Mud, step(0.13, 0.05, y + blotch * 0.05) * 0.55);
  paint.metal = 0;
  paint.rough = 0.27 + clamp(-blotch) * 0.3;
}

function paintBoot(spot: Spot, paint: Paint) {
  paintRubber(paint, spot);
  if (spot.y <= 0.4) return;
  put(paint, Yellow);
  over(paint, rgb("#7a4f16"), clamp(-spot.ridge) * 0.6);
}

function paintSole({ x, y, z, ridge }: Spot, paint: Paint) {
  put(paint, Yellow);
  const blotch = layeredNoise(x * 20, y * 20, z * 20, 2);
  over(paint, rgb("#6b4314"), clamp(-ridge * 1.4) * 0.7 + clamp(0.1 - blotch) * 0.5);
  paint.rough = 0.6;
}

export const rubberBoots = (): BootPiece[] => [
  {
    name: "сапог",
    keep: true,
    shape: creasedBoot,
    min: [-0.03, 0, -0.19],
    max: [0.34, 0.45, 0.38],
    step: 0.0085,
    triangleCount: 1800,
    detail: 0.95,
    paintSpot: paintBoot,
  },
  solePiece(paintSole),
];
