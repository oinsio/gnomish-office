import { noise } from "../../build/geometry/noise.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { backPaw, frontPaw } from "./body-shape.ts";
import { earAt, insideEar, onEar } from "./ear.ts";
import { nose } from "./face-shape.ts";
import { tailAt } from "./tail.ts";

// Приметы, которые есть у котёнка любого окраса: полоски, белое, тёмные кончики и голая кожа.

const { abs, cos, max, min, PI, sin, sqrt } = Math;

type OwnMarks = { stripe: number; white: number; point: number; skin: number };

/** Точка куска. `aside` это расстояние до середины, а `uneven` делает край пятен неровным. */
export type MarkSpot = { x: number; y: number; z: number; aside: number; uneven: number };

/** Полоска: `toEdge` это расстояние до её края, внутри меньше нуля. */
const stripeAt = ({ uneven }: MarkSpot, toEdge: number, blur: number) =>
  clamp(0.5 - (toEdge / blur) * 0.5 + uneven);

/** Три полоски на лбу, как буква «М». */
function stripesOnForehead(spot: MarkSpot): number {
  const { y, z, aside } = spot;
  const onTop = step(0.7, 0.74, y) * step(-0.1, 0.0, z);
  const inner =
    stripeAt(spot, abs(aside - 0.043 - 0.12 * max(0, y - 0.73)) - 0.0095, 0.014) *
    step(0.715, 0.735, y);
  const middle = stripeAt(spot, aside - 0.0085, 0.014) * step(0.745, 0.765, y);
  const outer =
    stripeAt(spot, abs(aside - 0.098 - 0.2 * max(0, y - 0.74)) - 0.009, 0.014) *
    step(0.735, 0.75, y);
  return max(max(inner, middle) * onTop, outer * onTop);
}

/** Полоски на щеке: высота и наклон. */
const cheekStripes = [
  [0.6, 0.25],
  [0.55, 0.1],
] as const;

/** Две полоски на щеке и полоски на макушке. */
function stripesBehindEyes(spot: MarkSpot): number {
  const { y, z, aside } = spot;
  const cheek = cheekStripes.map(
    ([height, tilt]) =>
      stripeAt(
        spot,
        abs(y - height - tilt * (aside - 0.24)) - 0.0095 * step(0.17, 0.24, aside),
        0.014,
      ) *
      step(0.195, 0.225, aside) *
      step(-0.05, 0.02, z),
  );
  const waves = abs(sin((z + 0.03 * cos(aside * 9)) * 30 + 1.2)) * 0.032;
  const crown = stripeAt(spot, waves - 0.012, 0.02) * step(0.06, 0, z) * step(0.6, 0.68, y);
  return max(...cheek, crown);
}

/** Белое растёт от губ: сначала подбородок и подушечки, потом нос и полоса на лбу, потом щёки. */
function whiteOnFace({ y, z, aside }: MarkSpot): number {
  const lips = sqrt((aside / 0.085) ** 2 + ((y - 0.515) / 0.052) ** 2);
  const blaze = max(aside / 0.05, (y - 0.6) / 0.24 + 0.35);
  const cheeks = sqrt((aside / 0.24) ** 2 + ((y - 0.47) / 0.16) ** 2);
  const ahead =
    max(1.42 - lips * 0.42, 0.98 - blaze * 0.38, 0.8 - cheeks * 0.35) * step(0.16, 0.26, z);
  return max(ahead, (0.62 - step(0.44, 0.58, y) * 0.6) * step(0.05, 0.2, z));
}

export function headOwnMarks(spot: MarkSpot): OwnMarks {
  const { x, y, z, aside } = spot;
  const ear = onEar(aside, y, z);
  const mask = step(0.2, 0.06, sqrt(x * x + (y - 0.585) ** 2)) * step(0.22, 0.32, z);
  const bareNose = step(0.0025, -0.0015, nose(x, y, z) - 0.0015) * step(0.4, 0.42, z);
  return {
    stripe: max(stripesOnForehead(spot), stripesBehindEyes(spot)) * (1 - ear),
    white: whiteOnFace(spot),
    point: max(ear, mask),
    skin: max(insideEar(earAt(aside, y, z)) * 0.98, bareNose),
  };
}

/** Насколько точка принадлежит хвосту и лапам. `share` это доля длины хвоста. */
type Limbs = { share: number; tail: number; leg: number };

function stripesOnBody(spot: MarkSpot, { share, tail, leg }: Limbs): number {
  const { x, y, z, aside } = spot;
  const ring = abs(sin(share * PI * 5.2 + 0.5));
  const onTail = tail * max(stripeAt(spot, 0.55 - ring, 0.5), step(0.86, 0.9, share));

  const band = abs(sin((z + 0.05 * cos(x * 11) + 0.02 * noise(x * 6, y * 9, z * 4)) * 18 + 0.9));
  const side =
    stripeAt(spot, (0.55 - band) * 0.1 - 0.03 * step(0.24, 0.4, y) + 0.02, 0.05) *
    step(0.2, 0.3, y);
  const spine = stripeAt(spot, aside - 0.013, 0.02) * step(0.38, 0.42, y) * step(0.12, 0.05, z);
  const onBack = (1 - tail) * (1 - leg) * max(side, spine);

  const cuff =
    abs(sin((y + 0.06 * aside) * 46 + 0.3 + 1.1 * noise(x * 14 + 3, y * 6, z * 14))) +
    0.3 * step(-0.1, 0.35, noise(x * 19, y * 9, z * 19 + 7));
  const onLegs = leg * stripeAt(spot, (0.8 - cuff) * 0.06, 0.03) * step(0.1, 0.125, y);
  return max(onTail, onBack, onLegs);
}

/** Белые носочки, грудка и живот, потом бока, а кончик хвоста отдельно. */
function whiteOnBody({ y, z, aside }: MarkSpot, { share, tail, leg }: Limbs): number {
  const sock = 1.12 - y * 3.3;
  const chest =
    1.18 -
    sqrt((aside / 0.14) ** 2 + ((y - 0.36) / 0.22) ** 2 + (max(0, 0.24 - z) / 0.13) ** 2) * 0.42;
  const belly = 0.98 - max(0, y - 0.17) * 3.2 - abs(z + 0.02) * 0.4;
  const white = max(leg * sock, chest * (1 - leg * 0.4), belly * step(0.32, 0.2, y));
  return mix(white, mix(0, 0.78, step(0.78, 0.86, share)), tail);
}

/** Подушечки пальцев: насколько они в стороне от середины лапы и насколько впереди. */
const toePads = [
  [-0.034, 0.032],
  [-0.012, 0.046],
  [0.012, 0.046],
  [0.034, 0.032],
] as const;

/** Голая кожа на подошвах. */
function skinOnSoles({ z, aside }: MarkSpot): number {
  const pads = [frontPaw, backPaw].map((paw) => {
    const x = aside - paw.x;
    const ahead = z - paw.z;
    const main = sqrt((x / 0.026) ** 2 + ((ahead + 0.012) / 0.02) ** 2);
    const toes = toePads.map(
      ([toeX, toeZ]) => sqrt((x - toeX) ** 2 + (ahead - toeZ) ** 2) / 0.0095,
    );
    return step(1.08, 0.95, min(main, ...toes));
  });
  return max(...pads);
}

export function bodyOwnMarks(spot: MarkSpot): OwnMarks {
  const { x, y, z } = spot;
  const { distance, share } = tailAt(x, y, z);
  const limbs: Limbs = {
    share,
    tail: step(0.03, 0.09, share) * step(0.13, 0.09, distance),
    leg: step(0.26, 0.17, y),
  };
  const { tail, leg } = limbs;
  return {
    stripe: stripesOnBody(spot, limbs),
    white: whiteOnBody(spot, limbs),
    point: max(tail * step(0.05, 0.4, share), leg * step(0.2, 0.07, y)),
    skin: y < 0.012 ? skinOnSoles(spot) : 0,
  };
}
