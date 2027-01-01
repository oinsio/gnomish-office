import { clamp } from "../../build/geometry/numbers.ts";

const { abs, max } = Math;

/** Глаз на лице. */
export type EyeMeasures = {
  /** Центр глаза и радиус яблока. */
  x: number;
  y: number;
  r: number;
  /** Насколько глаз повёрнут наружу и выдвинут вперёд. */
  yaw: number;
  out: number;
  /** Половина ширины разреза и насколько он открыт вверх и вниз. */
  w: number;
  up: number;
  low: number;
  /** Насколько внешний уголок выше внутреннего. */
  tilt: number;
  /**
   * Длина ресниц. У единицы есть ещё и стрелка у внешнего уголка, а без этого поля отдельных ресниц
   * нет.
   */
  lashes?: number;
};

/** Разрез глаза. `u` это место поперёк глаза, а ответ это высота от его середины. */
export function eyeOpening({ w, up, low, tilt }: EyeMeasures) {
  const aside = (u: number) => clamp(abs(u) / w);
  const middle = (u: number) => tilt * clamp(u / w, -1.6, 1.6);
  const top = (u: number) => middle(u) + up * (1 - aside(u + 0.004) ** 2.7);
  const bottom = (u: number) => middle(u) - low * (1 - aside(u + 0.006) ** 2.2);
  /** Где сходятся закрытые веки: дуга провисает вниз, как у спящего. */
  const seam = (u: number) => middle(u) - low * 0.7 * (1 - aside(u + 0.006) ** 2.2);
  /** Расстояние до края разреза: минус внутри. */
  const slit = (u: number, v: number) => max(max(v - top(u), bottom(u) - v) * 0.72, abs(u) - w);
  return { top, bottom, seam, slit };
}

export type EyeOpening = ReturnType<typeof eyeOpening>;
