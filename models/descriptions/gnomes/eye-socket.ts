import { smax, smin } from "../../build/geometry/blend.ts";
import { Frame, landOn } from "../../build/geometry/frame.ts";
import { mix, step } from "../../build/geometry/numbers.ts";
import type { Shape, Vector } from "../../build/model-description.ts";
import { type EyeMeasures, eyeOpening } from "./eye-opening.ts";
import { lashLine, shutLashLine } from "./eyelashes.ts";

const { abs, cos, exp, max, sin, sqrt } = Math;

/**
 * Глазница на лице `face`, когда очки сняты или подняты на лоб: веки, глазное яблоко и ресницы, а для
 * спящего ещё и закрытые веки.
 */
export function socket(face: Shape, measures: EyeMeasures) {
  const { x, y, r, yaw, w, out } = measures;
  const surface = landOn(face, [x, y, 0.9], [0, 0, -1]).origin[2];
  const frame = new Frame([x, y, surface - r + out], [sin(yaw), 0, cos(yaw)]);
  const opening = eyeOpening(measures);
  const { top, slit } = opening;

  const nearOpening = (u: number) => step(w * 1.12, w * 0.62, abs(u - 0.004));

  /** Толщина кожи над яблоком: над разрезом она поднимается складкой. */
  function thickness(u: number, v: number): number {
    const over = v - top(u);
    return 0.0105 + 0.0065 * step(-0.002, 0.008, over) * step(0.05, 0.026, over) * nearOpening(u);
  }

  /**
   * Надевает веки на лицо. `toFace` это расстояние до лица без глаз, `aside` это `x` без знака. За
   * внешним уголком веки понемногу растворяются в лице, поэтому скула и висок ровные. Переход нарочно
   * широкий: узкий оставляет вмятину, а краска кожи темнит её и выдаёт линией.
   */
  function lids(toFace: number, aside: number, py: number, pz: number): number {
    const { X: u, Y, Z: depth } = frame.at(aside, py, pz);
    const toBall = sqrt(u * u + Y * Y + depth * depth) - r;
    if (toBall > 0.09 || depth < -0.08) return toFace;
    const overLash = Y - top(u) - 0.04;
    let distance = smin(toFace, toBall - thickness(u, Y), 0.024);
    distance += 0.003 * exp(-(overLash ** 2) / 0.00003) * nearOpening(u);
    distance = smax(distance, -max(slit(u, Y), -(toBall + 0.008), -depth), 0.0055);
    return mix(toFace, distance, step(-0.08, 0.06, depth) * step(w * 2, w * 1.05, u));
  }

  /**
   * Закрытое веко накрывает разрез вместе с его тёмным краем и повторяет складку, а у границы полого
   * уходит под кожу.
   */
  const cover: Shape = (px, py, pz) => {
    const { X: u, Y, Z: depth } = frame.at(px, py, pz);
    const toBall = sqrt(u ** 2 + Y ** 2 + depth ** 2) - r;
    const toSlit = slit(u, Y);
    return max(
      toBall - thickness(u, Y) - 0.0022 + 0.012 * step(0.005, 0.016, toSlit),
      toSlit - 0.018,
      -toBall - 0.007,
      r * 0.3 - depth,
    );
  };

  const reach = w + 0.03;
  const [cx, cy, cz] = frame.out(0, 0, 0);
  return {
    E: frame,
    r,
    w,
    yaw,
    ...opening,
    lids,
    lashes: lashLine(frame, measures, opening),
    shutLashes: shutLashLine(frame, measures, opening),
    cover: {
      shape: cover,
      lo: [cx - reach, cy - reach, cz - reach] as Vector,
      hi: [cx + reach + r * 0.3, cy + reach + r * 0.3, cz + reach + r * 0.3] as Vector,
    },
  };
}

/** Готовая глазница. `E` это оси глаза: Z смотрит вперёд. */
export type EyeSocket = ReturnType<typeof socket>;
