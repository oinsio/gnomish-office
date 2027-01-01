import { noise } from "../../build/geometry/noise.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import type { CurlMarks } from "./curl-head.ts";
import { inOval, softly } from "./soft-spots.ts";
import { tailAt } from "./tail.ts";

// Спина у кошечки породы кёрл почти чёрная с редкими светлыми штрихами, лапы в полосках, а хвост
// светлый только у основания.

const { abs, max, min, sin, sqrt } = Math;

/** Точка туловища. `ragged` делает край пятен рваным. */
type BodySpot = { x: number; y: number; z: number; aside: number; ragged: number };

/** Светлые штрихи на спине: место, наклон и высота, выше которой штриха нет. */
const backStrokes = [
  { z: 0.038, tilt: 0.3, top: 0.405 },
  { z: -0.05, tilt: -0.35, top: 0.4 },
  { z: -0.115, tilt: 0.25, top: 0.36 },
];

/** Спина и плечи тёмные, а светлые штрихи и дуги их разрезают. */
function darkOnBack({ x, y, z, ragged }: BodySpot): number {
  const toHip = sqrt((z + 0.2) ** 2 + ((y - 0.25) * 0.9) ** 2);
  const wobble = 0.024 * noise(x * 11, y * 15, z * 13);
  let depth = max(y - 0.28, min(0.065 - abs(z - 0.105), y - 0.19), 0.12 - toHip) + wobble;
  for (const { z: strokeZ, tilt, top } of backStrokes) {
    const toStroke = abs(z - strokeZ - tilt * (y - 0.33));
    depth = min(depth, max(toStroke - 0.0085 + ragged, (y - top) * 0.6));
  }
  if (z > -0.24) depth = min(depth, abs(toHip - 0.088) - 0.0075 + ragged);
  const specks = softly(noise(x * 9, y * 17, z * 15) - 0.3, 0.3) * step(0.2, 0.23, y);
  return max(softly(depth, 0.02), specks);
}

/** Кольца на лапах: высота и половина ширины. */
const frontRings = [
  [0.19, 0.022],
  [0.139, 0.015],
  [0.097, 0.011],
] as const;
const backRings = [
  [0.184, 0.02],
  [0.133, 0.014],
  [0.093, 0.01],
] as const;

function darkOnLegs({ x, y, z, ragged }: BodySpot): number {
  const rings = (z > -0.03 ? frontRings : backRings).map(([height, half]) => {
    const toRing = abs(y - height - 0.02 * noise(x * 15, height * 40, z * 15));
    // Местами кольцо прерывается.
    const gap = 0.014 * step(0.25, 0.7, noise(x * 16 + height * 90, 3, z * 16));
    return softly(half - toRing + ragged * 1.6 - gap, 0.01);
  });
  return max(0, ...rings);
}

/** Бледные полоски на груди. */
const darkOnChest = ({ x, y, aside }: BodySpot): number =>
  0.52 * softly(sin((y + 0.5 * aside * aside) * 88 + 1.6 * noise(x * 12, y * 5, 3)) - 0.25, 0.6);

/** На хвосте после светлого места кольца едва видны, а кончик чёрный. */
const darkOnTail = (share: number): number =>
  max(
    step(0.19, 0.24, share) * (0.5 + 0.5 * step(-0.5, 0.1, sin(share * 27 + 1.5))),
    step(0.78, 0.84, share),
    step(0.09, 0.06, share),
  );

/** Узор кёрла на туловище. */
export function bodyCurl(x: number, y: number, z: number): CurlMarks {
  const aside = abs(x);
  const spot = { x, y, z, aside, ragged: 0.007 * noise(x * 30, y * 24, z * 34) };
  const { distance, share } = tailAt(x, y, z);
  const tail = step(0.02, 0.07, share) * step(0.13, 0.09, distance);
  const onLegs = step(0.225, 0.2, y);
  const onChest = step(0.14, 0.175, z) * step(0.125, 0.1, aside) * step(0.19, 0.215, y);
  const dark = mix(mix(darkOnBack(spot), darkOnLegs(spot), onLegs), darkOnChest(spot), onChest);
  const blaze = softly(inOval(x, y - 0.33, [0.032, 0.042]), 0.5) * step(0.15, 0.19, z);
  const belly =
    step(0.215, 0.2, y) *
    step(0.15, 0.17, y) *
    step(0.075, 0.05, aside) *
    step(0.09, 0.07, abs(z + 0.03));
  return [mix(dark * (1 - blaze), darkOnTail(share), tail), max(blaze, belly) * (1 - tail), 0];
}
