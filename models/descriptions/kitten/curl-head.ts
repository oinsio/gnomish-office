import { noise } from "../../build/geometry/noise.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import { earAt, onEar } from "./ear.ts";
import { eye } from "./eye.ts";
import { nose } from "./face-shape.ts";
import { inOval, softly } from "./soft-spots.ts";

// Узор кошечки породы кёрл снят с фотографий. Здесь её голова, а туловище лежит в `curl-body.ts`.

const { abs, max, min, sqrt } = Math;

/** Приметы узора кёрла: тёмное, светлое и тёплое. */
export type CurlMarks = [dark: number, light: number, warm: number];

/** Точка головы. `aside` это расстояние до середины, а `ragged` делает край пятен рваным. */
type HeadSpot = { x: number; y: number; z: number; aside: number; ragged: number };

/** Полоска: `distance` это расстояние до её середины, `half` половина ширины. */
const streak = ({ ragged }: HeadSpot, distance: number, half: number) =>
  softly(half - abs(distance) + ragged, 0.007);

/** Две узкие вытянутые петельки между бровей, открытые кверху. */
function loopsOnForehead({ x, y, aside, ragged }: HeadSpot): number {
  const below = max(0, 0.772 - y);
  const center = aside - 0.0265 + 0.01 * noise(y * 30, x > 0 ? 2 : 7, 1);
  const half = 0.0125 * sqrt(max(0, 1 - (below / 0.034) ** 2));
  return (
    softly(0.0062 - abs(abs(center) - half) + ragged * 1.3, 0.007) *
    step(0.733, 0.742, y) *
    step(-0.75, -0.35, noise(x * 30 + 3, y * 26, 2))
  );
}

/**
 * На лбу две жирные полосы над глазами, между ними две петельки. Выше они сливаются в тёмную шапочку,
 * которая уходит на затылок.
 */
function darkOnCrown(spot: HeadSpot): number {
  const { x, y, z, aside } = spot;
  const front = step(0.06, 0.16, z);
  const brow = streak(spot, aside - 0.078 - 0.12 * (y - 0.76), 0.0125) * step(0.728, 0.745, y);
  const middle = streak(spot, aside, 0.0045) * step(0.775, 0.8, y);
  const cap = softly(
    min(0.118 - aside, max(y - 0.848, 0.05 - z)) + 0.035 * noise(x * 22, y * 9, z * 22),
    0.02,
  );
  return max(max(loopsOnForehead(spot), brow, middle) * front, cap);
}

/**
 * От уголка глаза и из-под глаза назад идут полосы, а от внутреннего уголка вниз вдоль носа
 * спускается дорожка.
 */
function darkOnCheek(spot: HeadSpot): number {
  const { x, y, z, aside, ragged } = spot;
  const back = 0.3 - z;
  const cheek = max(
    streak(spot, y - 0.64 + 0.16 * back, 0.0085) * step(0.192, 0.206, aside),
    streak(spot, y - 0.572 + 0.2 * back, 0.0085) * step(0.15, 0.175, aside),
    streak(spot, y - 0.52 + 0.12 * back, 0.006) * step(0.18, 0.2, aside),
  );
  const tear =
    0.8 *
    softly(0.009 - abs(aside - 0.066 + 0.3 * (0.615 - y)) + ragged, 0.016) *
    step(0.555, 0.59, y) *
    step(0.63, 0.61, y) *
    step(0.28, 0.32, z);
  const specks = softly(noise(x * 10 + 4, y * 13, z * 10) - 0.32, 0.25) * step(0.05, -0.03, z);
  return max(cheek, tear, specks);
}

/** Вокруг глаз белые «очки», а над внутренним уголком светлая полоска. */
function lightAroundEyes({ y, z, aside, ragged }: HeadSpot): number {
  const { X: u, Y, Z: ahead } = eye.E.at(aside, y, z);
  const toSlit = eye.slit(u, Y);
  const glasses =
    softly(0.021 - toSlit + ragged * 0.5, 0.008) *
    step(-0.008, 0.002, toSlit) *
    step(-0.01, 0.03, ahead) *
    max(step(0.0, -0.025, Y), step(-0.025, -0.055, u));
  const half = mix(0.013, 0.004, step(0.68, 0.75, y));
  const flare =
    softly(half - abs(aside - 0.064 - 0.1 * (y - 0.68)) + ragged * 1.4, 0.018) *
    step(0.63, 0.665, y) *
    step(0.765, 0.73, y) *
    step(0.2, 0.26, z);
  return max(glasses, flare);
}

function lightOnMuzzle({ y, z, aside }: HeadSpot): number {
  const chin = softly(inOval(aside, y - 0.49, [0.085, 0.045]), 0.5) * step(0.27, 0.33, z);
  const lips = softly(inOval(aside, y - 0.523, [0.07, 0.03]), 0.7) * step(0.34, 0.38, z);
  return max(chin, lips);
}

/** Тёплое лежит на спинке носа и на его кончике. */
function warmOnNose({ x, y, z, aside }: HeadSpot, ear: number): number {
  const bridge =
    clamp(1.25 - sqrt((aside / 0.034) ** 2 + ((y - 0.612) / 0.05) ** 2)) * step(0.33, 0.38, z);
  const tip = step(0.004, 0.0, nose(x, y, z)) * step(0.4, 0.42, z);
  return max(bridge * (1 - ear), tip);
}

/** Узор кёрла на голове. */
export function headCurl(x: number, y: number, z: number): CurlMarks {
  const aside = abs(x);
  const spot = { x, y, z, aside, ragged: 0.007 * noise(x * 48, y * 17, z * 30) };
  const ear = onEar(aside, y, z);
  const light = max(lightAroundEyes(spot), lightOnMuzzle(spot)) * (1 - ear);
  const dark = max(darkOnCrown(spot), darkOnCheek(spot)) * (1 - ear) * (1 - light);
  const backOfEar = ear * step(0.002, -0.006, earAt(aside, y, z).above);
  return [dark + backOfEar, light, warmOnNose(spot, ear)];
}
