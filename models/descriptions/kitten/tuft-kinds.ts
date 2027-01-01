import { noise } from "../../build/geometry/noise.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { dot, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { eye } from "./eye.ts";
import { headPiece } from "./fur-flow.ts";
import { HEAD } from "./joints.ts";
import type { KittenHead } from "./kitten.ts";
import { tailAt } from "./tail.ts";

const { abs, acos, hypot, PI, sin } = Math;

/** Какая прядь растёт в точке. */
export type Tuft = {
  /** Половина ширины и длина. */
  width: number;
  long: number;
  /** Насколько отстаёт от тела кончик. */
  lift: number;
  /** Как близко могут расти соседи. */
  gap: number;
  /** Насколько прядь свисает. */
  drop?: number;
  /** Насколько прядь мягкая: мягкая утоплена глубже и почти не темнеет у корня. */
  soft?: number;
  /** Короткий волосок, который лежит на коже. */
  flat?: boolean;
};

/** Отсюда считаем, насколько точка головы далеко от середины мордочки. */
const muzzleWay = unit([0, -0.02, 1]);

/** Возле глаз прядей нет. */
function isNearEye([x, y, z]: Vector): boolean {
  if (z <= 0.05) return false;
  const { X: u, Y } = eye.E.at(abs(x), y, z);
  return hypot(u, Y) < 0.125;
}

/**
 * Перед краем густой шерсти растут редкие короткие волоски, поэтому мордочка не похожа на маску.
 * `far` это угол от середины мордочки, а `edge` угол, с которого начинается густая шерсть.
 */
function shortHair(far: number, edge: number, y: number): Tuft | undefined {
  if (far < edge - 0.42 || y < 0.5) return undefined;
  const near = step(edge - 0.42, edge, far);
  return {
    width: 0.0027,
    long: mix(0.035, 0.06, near),
    lift: 0,
    gap: mix(0.034, 0.0165, near),
    soft: 0.3,
    flat: true,
  };
}

function headTuft(point: Vector, { ear }: KittenHead): Tuft | undefined {
  const [x, y, z] = point;
  const aside = abs(x);
  if (ear(aside, y, z) < 0.016 || isNearEye(point)) return undefined;
  const way = unit(subtract(point, HEAD));
  if (way[1] < -0.72) return undefined;
  const far = acos(clamp(dot(way, muzzleWay), -1, 1));
  const cheek =
    step(0.7, 0.6, y) * step(0.4, 0.48, y) * step(0.15, 0.22, aside) * step(-0.04, 0.08, z);
  const crown = step(0.79, 0.85, y) * step(0.13, 0.04, aside) * step(-0.02, 0.08, z);
  const edge = mix(1.14, 1.02, cheek) + 0.1 * noise(x * 17, y * 17, z * 17);
  if (far < edge) return shortHair(far, edge, y);
  const thick = step(edge, edge + 0.55, far);
  return {
    width: mix(0.01, 0.0185, thick) + 0.004 * cheek * thick,
    long: mix(0.075, 0.12, thick) + 0.05 * cheek * mix(0.4, 1, thick) + 0.03 * crown,
    lift: mix(0.001, 0.011, thick) + 0.034 * cheek * thick + 0.024 * crown,
    gap: mix(0.0145, 0.0225, thick),
    drop: 0.55 * cheek,
    soft: 1 - thick,
  };
}

function tailTuft(share: number): Tuft {
  const fluffy = sin(PI * clamp(share * 0.9 + 0.06)) ** 0.7;
  return {
    width: 0.0185,
    long: mix(0.09, 0.14, fluffy) * mix(0.7, 1, step(0.05, 0.2, share)),
    lift: mix(0.012, 0.034, fluffy) * step(0.03, 0.2, share),
    gap: 0.0235,
  };
}

/**
 * Загривок у стоящего котёнка спрятан в голове, а у спящего открыт и растянут, поэтому шерсть там гуще
 * и длиннее.
 */
const napeTuft: Tuft = { width: 0.021, long: 0.11, lift: 0.004, gap: 0.015 };

function bodyTuft(point: Vector, normal: Vector, head: KittenHead): Tuft | undefined {
  const [x, y, z] = point;
  const toHead = head.shape(x, y, z);
  if (toHead < -0.004) return z > 0.17 || toHead < -0.15 ? undefined : napeTuft;
  const { distance, share } = tailAt(x, y, z);
  if (share > 0.05 && distance < 0.075) return tailTuft(share);
  const leg = step(0.24, 0.19, y);
  // На лапах и на животе шерсть короткая, её заменяет краска.
  if (leg > 0.35 || normal[1] < -0.75) return undefined;
  const bib = step(0.13, 0.19, z) * step(0.2, 0.27, y) * step(0.15, 0.1, abs(x));
  return {
    width: mix(0.0195, 0.0175, bib),
    long: mix(mix(0.13, 0.095, leg), 0.14, bib),
    lift: mix(0.009, 0.026, bib),
    gap: mix(0.026, 0.0215, bib),
    soft: 0.7 * step(0.05, 0.35, leg),
  };
}

/** Какая прядь растёт в точке куска. Ничего не отдаёт там, где шерсть короткая. */
export const tuftAt = (
  piece: string,
  point: Vector,
  normal: Vector,
  head: KittenHead,
): Tuft | undefined =>
  piece === headPiece ? headTuft(point, head) : bodyTuft(point, normal, head);
