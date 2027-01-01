import { smax } from "../../build/geometry/blend.ts";
import { Frame } from "../../build/geometry/frame.ts";
import { clamp, mix, step } from "../../build/geometry/numbers.ts";
import type { Shape, Vector } from "../../build/model-description.ts";

const { abs, max, sqrt } = Math;

// Здесь описано левое ухо. Для правого функции спрашивают с тем же `x` без знака.

/** Место уха: начало у корня, ось Z смотрит из раковины, ось Y идёт к кончику. */
export const earFrame = new Frame([0.158, 0.79, 0.135], [0.42, 0.12, 1], [0.36, 1, -0.02]);

const earLength = 0.25;
const earHalfWidth = 0.108;
/** Насколько края уха загнуты вперёд. */
const curl = 4.2;

/** Точка раковины в осях уха. `height` говорит, насколько она выше кожи. */
export const inShell = (across: number, along: number, height: number): Vector =>
  earFrame.out(across, along, height + curl * across * across);

/** Место точки на ухе: вдоль к кончику, над серединой лепестка и за его краем. */
type EarPlace = { along: number; above: number; rim: number };

/** Ухо это загнутый лепесток. */
export function earAt(x: number, y: number, z: number): EarPlace {
  const { X: across, Y: along, Z: forward } = earFrame.at(x, y, z);
  const above =
    forward - curl * across * across * (1 - 0.5 * clamp(along / earLength)) + 0.32 * along * along;
  if (along > earLength) {
    return { along, above, rim: sqrt(across * across + (along - earLength) ** 2) };
  }
  const grown = max(0, (along + 0.02) / (earLength + 0.02));
  const half = earHalfWidth * max(0, 1 - grown ** 1.25) ** 0.72;
  return { along, above, rim: (abs(across) - half) * 0.82 };
}

export const ear: Shape = (x, y, z) => {
  const { along, above, rim } = earAt(x, y, z);
  const thickness = mix(0.02, 0.009, clamp(along / earLength));
  return smax(smax(rim, abs(above) - thickness, 0.014), -0.05 - along, 0.02) * 0.72;
};

/** Лежит ли точка на ухе: 1 на нём и 0 на голове. */
export const onEar: Shape = (x, y, z) =>
  step(0.004, -0.004, ear(x, y, z) - 0.004) * step(0.76, 0.82, y);

/** Насколько точка глубоко в раковине. */
export const insideEar = ({ along, above, rim }: EarPlace): number =>
  step(-0.008, -0.026, rim) * step(-0.002, 0.006, above) * step(0.0, 0.045, along);
