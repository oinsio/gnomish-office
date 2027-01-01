import { smax, smin } from "../../build/geometry/blend.ts";
import { Frame } from "../../build/geometry/frame.ts";
import { capsule, sphere } from "../../build/geometry/solids.ts";
import type { Shape } from "../../build/model-description.ts";
import { NECK } from "./knots.ts";

/** Длина уха и толщина у корня: снаружи и у углубления раковины. */
export type EarMeasures = { length: number; rim: number; hollow: number };

/** Ухо стоит в своих осях: X идёт к кончику, Y вверх, Z из раковины наружу. */
const frame = new Frame([0.292, NECK + 0.205, -0.045], [0.42, -0.02, 1], [-0.1, 1, 0]);

/** Место сбоку от мочки, откуда к ней летит гвоздик. */
export const besideLobe = frame.out(0.035, -0.082, 0.2);
export const earOutward = frame.direct(0, 0, 1);

/** Левое ухо. Для правого функции спрашивают с тем же `x` без знака. */
export function createEar({ length, rim, hollow }: EarMeasures) {
  const blade = capsule([0.02, 0, 0], [length, 0.035, 0], rim, 0.014);
  const root = capsule([-0.03, -0.055, 0], [0.09, -0.035, 0], 0.06, 0.055);
  const shell = capsule([0.05, -0.004, 0], [length * 0.84, 0.032, 0], hollow, 0.006);
  const ridge = capsule([0.07, -0.04, 0], [0.14, 0.03, 0], 0.016, 0.012);
  const knob = sphere([0.055, -0.02, 0.012], 0.018);

  /** Насколько ухо загнуто вверх на расстоянии `along` от корня. */
  const rise = (along: number) => (0.1 * along) / length + 0.09 * (along / length) ** 2;

  /** Расстояние до углубления раковины. */
  const toShell = (along: number, height: number, forward: number) =>
    shell(along, height, (forward - 0.036) * 1.55);

  const shape: Shape = (x, y, z) => {
    const { X: along, Y: across, Z } = frame.at(x, y, z);
    const forward = Z + along * along * 0.9;
    const straight = across - rise(along) * 0.9;
    const flat = (forward + 0.008) * 2.3;
    let distance = smin(blade(along, straight, flat), root(along, across, flat), 0.06);
    distance = smax(distance, -toShell(along, straight, forward), 0.018);
    distance = smin(distance, ridge(along, across, forward * 1.4), 0.04);
    return smin(distance, knob(along, across, forward), 0.02) * 0.45;
  };

  /** Место точки в раковине: расстояние до углубления и как далеко она от корня уха. */
  function inShell(x: number, y: number, z: number): { toHollow: number; along: number } {
    const { X: along, Y: across, Z } = frame.at(x, y, z);
    const forward = Z + along * along * 0.9;
    return { toHollow: toShell(along, across - rise(along) * 0.9, forward), along };
  }

  return { shape, inShell };
}

export type Ear = ReturnType<typeof createEar>;
