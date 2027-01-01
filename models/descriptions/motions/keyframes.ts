import { clamp, mix } from "../../build/geometry/numbers.ts";
import { mixVectors } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";

const { max, PI, sin } = Math;

// Время движения идёт долями: 0 в начале и 1 в конце.

/** Волна: `times` раз за движение, с опозданием на долю `lag`. */
export const wave = (share: number, times = 1, lag = 0): number =>
  sin((share * times - lag) * 2 * PI);

/**
 * Опорный кадр: доля времени, значение и ход. Ход 2 разгоняется к кадру, как удар, а ход 0.5 тормозит.
 * Без хода движение плавное.
 */
export type Keyframe<T> = [moment: number, value: T, course?: number];

/** Между какими кадрами мы сейчас и насколько близко ко второму. Движение замкнуто в круг. */
function findFrames<T>(share: number, frames: Keyframe<T>[]) {
  const first = frames[0] as Keyframe<T>;
  const last = frames.at(-1) as Keyframe<T>;
  const index = frames.findLastIndex(([moment]) => moment <= share);
  const [fromMoment, from] = frames[index] ?? [last[0] - 1, last[1]];
  const [toMoment, to, course] = frames[index + 1] ?? [first[0] + 1, first[1], first[2]];
  const passed = clamp((share - fromMoment) / max(1e-9, toMoment - fromMoment));
  return { from, to, near: course ? passed ** course : passed * passed * (3 - 2 * passed) };
}

/** Число в этот момент движения. */
export function levelAt(share: number, ...frames: Keyframe<number>[]): number {
  const { from, to, near } = findFrames(share, frames);
  return mix(from, to, near);
}

/** Точка, направление или три угла в этот момент движения. */
export function pointAt(share: number, ...frames: Keyframe<Vector>[]): Vector {
  const { from, to, near } = findFrames(share, frames);
  return mixVectors(from, to, near);
}
