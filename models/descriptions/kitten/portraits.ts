import { smin } from "../../build/geometry/blend.ts";
import { layeredNoise, noise } from "../../build/geometry/noise.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { onEar } from "./ear.ts";
import { softly } from "./soft-spots.ts";
import { tailAt } from "./tail.ts";

// Рисунки двух живых кошек, чёрно-белой и трёхцветной, сняты с фотографий. Поэтому каждое пятно стоит
// на своём месте, а левый бок не похож на правый.

const { abs, max, min, sin, sqrt } = Math;

/** Приметы рисунка: чёрное у чёрно-белой кошки, серое и рыжее у трёхцветной. */
type PortraitMarks = [black: number, grey: number, ginger: number];

/** Пятно: его середина и размеры по осям X, Y и Z. Слева от котёнка `x` больше нуля. */
type Patch = [x: number, y: number, z: number, sizeX: number, sizeY: number, sizeZ: number];

const BLACK_PATCHES: Patch[] = [
  [0.13, 0.32, 0.06, 0.08, 0.085, 0.047],
  [0.15, 0.345, -0.068, 0.09, 0.085, 0.05],
  [0.15, 0.325, -0.192, 0.09, 0.075, 0.046],
  [-0.13, 0.325, 0.055, 0.08, 0.09, 0.044],
  [-0.15, 0.325, -0.1, 0.09, 0.068, 0.062],
  [0, 0.355, -0.285, 0.05, 0.05, 0.05],
  [0.113, 0.15, -0.25, 0.045, 0.045, 0.035],
  [-0.113, 0.15, -0.25, 0.045, 0.045, 0.035],
  [-0.055, 0.16, 0.14, 0.025, 0.04, 0.05],
];
const GREY_PATCHES: Patch[] = [
  [0.15, 0.29, -0.2, 0.09, 0.1, 0.082],
  [-0.15, 0.31, -0.17, 0.09, 0.105, 0.078],
];
const GINGER_PATCHES: Patch[] = [
  [0.13, 0.34, 0.015, 0.075, 0.075, 0.04],
  [-0.13, 0.345, 0.085, 0.075, 0.062, 0.04],
  [-0.1, 0.41, -0.045, 0.07, 0.06, 0.055],
  [0.07, 0.45, 0.06, 0.04, 0.04, 0.035],
  [0, 0.41, -0.25, 0.13, 0.075, 0.075],
  [0.15, 0.17, -0.2, 0.06, 0.045, 0.07],
  [-0.15, 0.19, -0.215, 0.06, 0.045, 0.06],
];

/** Насколько точка глубоко в пятнах: больше нуля внутри. Край неровный, как у шерсти. */
function inPatches(patches: Patch[], x: number, y: number, z: number): number {
  const rough = 0.1 * layeredNoise(x * 13 + 3, y * 13, z * 13, 2);
  return patches.reduce(
    (depth, [patchX, patchY, patchZ, sizeX, sizeY, sizeZ]) =>
      max(
        depth,
        1 -
          sqrt(
            ((x - patchX) / sizeX) ** 2 + ((y - patchY) / sizeY) ** 2 + ((z - patchZ) / sizeZ) ** 2,
          ) +
          rough,
      ),
    -9,
  );
}

/** Нижняя граница тёмной маски: спереди она идёт над щеками, а сзади по затылку. */
function maskEdge(x: number, z: number, front: number): number {
  const aside = abs(x);
  const ahead = mix(mix(0.6, 0.562, step(0.07, 0.13, aside)), 0.53, step(0.17, 0.24, aside));
  const behind = mix(0.5, 0.62, step(0.1, 0.2, aside) * step(-0.12, 0.0, z));
  return mix(behind, ahead, front);
}

/** Белая полоса между глаз. У чёрно-белой кошки она широкая и прямая. */
function wideStripe(x: number, y: number): number {
  const risen = clamp((y - 0.6) / 0.2);
  const half = mix(0.07, 0.008, risen ** 0.8);
  return min(half - abs(x - (0.002 + 0.022 * risen)), 0.8 - y);
}

/** Белая полоса трёхцветной кошки узкая и извилистая. */
function slimStripe(x: number, y: number): number {
  const risen = clamp((y - 0.6) / 0.15);
  const half = mix(0.05, 0.007, min(1, risen * 2.6));
  return min(half - abs(x - (0.012 * sin(risen * 9) + 0.006)), 0.75 - y);
}

/** Маска на голове: выше нижней границы шерсть тёмная, а между глаз идёт белая полоса. */
function inMask(stripe: (x: number, y: number) => number, x: number, y: number, z: number): number {
  const rough = 0.01 * layeredNoise(x * 24 + 9, y * 24, z * 24, 2);
  const front = step(0.08, 0.2, z);
  return min(y - maskEdge(x, z, front), mix(1, -stripe(x, y), front)) + rough;
}

/**
 * Пятнышко сердечком, обведённое по фотографиям: две дольки, круглый низ и узкий край в сторону носа.
 * Дольки отсчитаны от середины пятнышка.
 */
const HEART = [
  [-0.47, 0.27, 0.41],
  [0.43, 0.09, 0.35],
  [-0.12, -0.24, 0.45],
  [0.82, -0.08, 0.16],
] as const;
const heartSize = 0.0243;

/** Насколько точка глубоко в сердечке: больше нуля внутри. */
const inHeart = (x: number, y: number): number =>
  -HEART.reduce(
    (distance, [right, up, radius]) =>
      smin(
        distance,
        sqrt((x - right * heartSize) ** 2 + (y - up * heartSize) ** 2) - radius * heartSize,
        0.38 * heartSize,
      ),
    9,
  );

/**
 * Чёрное у носа. Справа от него, если смотреть глазами котёнка, стоит пятнышко сердечком. Сам нос
 * снизу тоже чёрный, и клин сужается к губе. Край у пятен чуть рваный, потому что это шерсть.
 */
function atLip(x: number, y: number): number {
  const ragged = 0.0011 * noise(x * 150, y * 330, 3) + 0.0007 * noise(x * 330, y * 500, 8);
  const under = 0.558 - y;
  const wedge = min(0.0185 * sqrt(max(0, 1 - under / 0.034)) - abs(x + 0.003), under);
  return max(inHeart(x + 0.0405, y - 0.5395) + ragged, wedge + ragged * 0.6);
}

/** Рыжее у трёхцветной лежит на лбу слева и на щеках, между серым и белым. */
function gingerOnHead(x: number, y: number, z: number): number {
  const spot = (spotX: number, spotY: number, [sizeX, sizeY]: [number, number]) =>
    1 -
    sqrt(((x - spotX) / sizeX) ** 2 + ((y - spotY) / sizeY) ** 2) +
    0.5 * layeredNoise(x * 26, y * 26, 4, 2);
  const combed = 0.45 * noise(x * 75 - y * 22, y * 9, 5);
  const brow = max(spot(0.05, 0.752, [0.03, 0.05]), spot(0.078, 0.79, [0.036, 0.036])) + combed;
  const cheek = spot(x < 0 ? -0.25 : 0.255, 0.585, [0.06, 0.05]);
  const crown = spot(-0.1, 0.84, [0.06, 0.035]);
  return max(
    softly(brow, 0.45) * step(0.05, 0.12, z),
    softly(cheek, 0.45) * step(-0.02, 0.06, z) * step(0.3, 0.24, z),
    softly(crown, 0.45) * step(0.1, 0.0, z),
  );
}

/** Рисунки кошек на голове. */
export function headPortraits(x: number, y: number, z: number): PortraitMarks {
  const ear = onEar(abs(x), y, z);
  return [
    max(
      ear,
      softly(inMask(wideStripe, x, y, z), 0.02),
      softly(atLip(x, y), 0.008) * step(0.36, 0.38, z),
    ),
    max(ear, softly(inMask(slimStripe, x, y, z), 0.02)),
    gingerOnHead(x, y, z) * (1 - ear),
  ];
}

/** Рисунки кошек на туловище. Хвост у чёрно-белой чёрный, а у трёхцветной рыжий только у основания. */
export function bodyPortraits(x: number, y: number, z: number): PortraitMarks {
  const { distance, share } = tailAt(x, y, z);
  const tail = step(0.02, 0.07, share) * step(0.13, 0.09, distance);
  const inside = (patches: Patch[]) => softly(inPatches(patches, x, y, z), 0.3);
  return [
    max(tail, inside(BLACK_PATCHES)),
    max(tail * step(0.1, 0.25, share), inside(GREY_PATCHES)),
    max(tail * step(0.3, 0.12, share), inside(GINGER_PATCHES)) *
      (1 - tail * step(0.12, 0.3, share)),
  ];
}
