// Ботинки из кожи с ремнями. Пары отличаются пряжками, носком, опушкой и краской.

import { inFrame, landOn } from "../../build/geometry/frame.ts";
import { layeredNoise, noise } from "../../build/geometry/noise.ts";
import { clamp, step } from "../../build/geometry/numbers.ts";
import { disc, sphere, strip } from "../../build/geometry/solids.ts";
import type { Paint, Shape, Spot, Vector } from "../../build/model-description.ts";
import { crease, LEG_ASIDE } from "../gnomes/figure.ts";
import { nearest } from "../gnomes/nearest.ts";
import {
  buckle,
  LEATHER,
  leather,
  over,
  type Palette,
  paintBrass,
  put,
  rgb,
  roundBuckle,
  stitch,
  THREAD,
} from "../paint.ts";
import { type BootPiece, solePiece } from "./boot-piece.ts";
import { BootClasp, type BootStyle } from "./boot-styles.ts";
import { foot, fromLeg } from "./foot.ts";

const { abs, atan2, cos, floor, max, min, sin, sqrt } = Math;

/** Высота середины верхнего ремня. */
const cuffHeight = 0.352;

/** Складки на подъёме ботинка. */
const creasedFoot: Shape = (x, y, z) =>
  foot(x, y, z) -
  0.008 *
    crease(y * 1.2 - z * 0.5, x * 2, z * 2, 13) *
    step(0.32, 0.26, y) *
    step(0.1, 0.16, y) *
    step(0.16, 0.06, z);

/** Шов, который отделяет носок. */
function toeSeam({ x, y, z }: Spot): number {
  const toSeam = abs(z - 0.075 - (y - 0.1) * -0.35);
  const count = x * 30 + y * 30;
  const thread = step(0.14, 0.24, 0.5 - abs(count - floor(count) - 0.5));
  return (1 - step(0.002, 0.0035, abs(toSeam - 0.004))) * thread * 0.5 * step(0.24, 0.18, y);
}

const instepBand = strip(0.007, 0.009, 0.005);
const cuffBand = strip(0, 0.011, 0.008);

const instepStrap: Shape = (x, y, z) =>
  instepBand(foot(x, y, z), max(abs(y - 0.165 - z * 0.55) - 0.021, z - 0.1));

const cuffStrap: Shape = (x, y, z) =>
  cuffBand(fromLeg(x, z) - 0.121 - 0.012 * step(0.33, 0.39, y), abs(y - cuffHeight) - 0.036);

const bothStraps: Shape = (x, y, z) => min(cuffStrap(x, y, z), instepStrap(x, y, z));

function paintStraps(spot: Spot, paint: Paint) {
  leather(paint, spot);
  if (spot.y <= 0.3) return;
  const around = atan2(spot.x - LEG_ASIDE, spot.z) * 0.13;
  over(paint, THREAD, stitch(abs(spot.y - cuffHeight) - 0.041, around) * 0.75);
}

const wool: Shape = (x, y, z) => {
  const angle = atan2(x - LEG_ASIDE, z + 0.01);
  const [c, s] = [cos(angle), sin(angle)];
  const roll = sqrt((fromLeg(x, z) - 0.117) ** 2 + ((y - 0.362) * 0.8) ** 2) - 0.037;
  return (
    roll - 0.016 * layeredNoise(c * 7, y * 30, s * 7, 3) - 0.005 * noise(c * 26, y * 60, s * 26)
  );
};

function paintWool({ ridge, wideRidge }: Spot, paint: Paint) {
  put(paint, rgb("#eadbbd"));
  over(paint, rgb("#8d7049"), clamp(-wideRidge * 1.2) * 0.75 + clamp(-ridge) * 0.3);
  over(paint, rgb("#fffaf0"), clamp(wideRidge) * 0.6);
  paint.rough = 0.95;
}

const furTrim: BootPiece = {
  name: "опушка",
  keep: true,
  soft: true,
  shape: wool,
  min: [-0.05, 0.28, -0.2],
  max: [0.35, 0.45, 0.2],
  step: 0.007,
  triangleCount: 1728,
  detail: 1,
  paintSpot: paintWool,
};

/** Латунный носок с девятью заклёпками по краю. */
function toeCap(): BootPiece {
  const plate = strip(0.004, 0.009, 0.006);
  const rivets = Array.from({ length: 9 }, (_, index) => {
    const angle = (index - 4) * 0.33;
    const from: Vector = [LEG_ASIDE + 0.012 + sin(angle) * 0.5, 0.074, 0.15 + cos(angle) * 0.5];
    const [x, y, z] = landOn(foot, from, [-sin(angle), 0, -cos(angle)]).origin;
    return sphere([x + sin(angle) * 0.013, y, z + cos(angle) * 0.013], 0.0095);
  });
  const plateOnToe: Shape = (x, y, z) =>
    plate(foot(x, y, z), max(0.155 - z + (y - 0.1) * 0.18, 0.045 - y));
  return {
    name: "носок ботинка",
    keep: true,
    shape: nearest(plateOnToe, ...rivets),
    min: [-0.02, 0.03, 0.12],
    max: [0.32, 0.24, 0.36],
    step: 0.0068,
    triangleCount: 648,
    detail: 1.1,
    paintSpot: paintBrass,
  };
}

/** Латунная шишка: диск с шариком. */
const boss = nearest(disc([0, 0, 0.004], 0.026, 0.009, 0.004), sphere([0, 0, 0.01], 0.013));

/** Пряжки стоят на верхнем ремне сбоку, на подъёме и на верхнем ремне спереди. */
function clasps({ clasp, isFurred }: BootStyle, straps: Shape): Shape {
  const outer = nearest(straps, foot);
  const instep = landOn(outer, [LEG_ASIDE + 0.4, 0.19, 0.05], [-1, 0, -0.08]);
  const instepBuckle = clasp === BootClasp.square ? buckle(0.026, 0.03) : roundBuckle(0.028);
  if (isFurred) return inFrame(instep, instepBuckle);
  const side = landOn(outer, [LEG_ASIDE + 0.35, cuffHeight, 0.24], [-0.75, 0, -0.55]);
  const front = landOn(outer, [LEG_ASIDE - 0.06, cuffHeight, 0.4], [0.15, 0, -1]);
  if (clasp === BootClasp.bosses)
    return nearest(...[side, instep, front].map((at) => inFrame(at, boss)));
  return nearest(
    inFrame(instep, instepBuckle),
    inFrame(side, buckle(0.034, 0.041)),
    inFrame(front, sphere([0, 0, 0.002], 0.013)),
  );
}

export function leatherBoots(style: BootStyle): BootPiece[] {
  const { hide, hasCap, isFurred, isPlated, paintSole } = style;
  const skin: Palette = [rgb(hide), LEATHER[1], LEATHER[2]];
  const straps = isFurred ? instepStrap : bothStraps;
  return [
    {
      name: "ботинок",
      shape: creasedFoot,
      min: [-0.03, 0, -0.19],
      max: [0.34, 0.48, 0.38],
      step: 0.0095,
      triangleCount: 1008,
      detail: 0.95,
      paintSpot: (spot, paint) => {
        leather(paint, spot, skin);
        over(paint, THREAD, toeSeam(spot));
      },
    },
    solePiece(paintSole),
    {
      name: "ремни ботинка",
      keep: true,
      shape: straps,
      min: [-0.04, 0.05, -0.2],
      max: [0.34, 0.42, 0.19],
      step: 0.0078,
      triangleCount: 864,
      detail: 0.9,
      paintSpot: isPlated ? paintBrass : paintStraps,
    },
    ...(isFurred ? [furTrim] : []),
    ...(hasCap ? [toeCap()] : []),
    {
      name: "пряжки ботинка",
      keep: true,
      shape: clasps(style, straps),
      min: [0.02, 0.1, -0.12],
      max: [0.34, 0.42, 0.2],
      step: 0.0048,
      triangleCount: isFurred ? 216 : 648,
      detail: 1.3,
      paintSpot: paintBrass,
    },
  ];
}
