/** Не выпускает число за границы. */
export const clamp = (value: number, lowest = 0, highest = 1): number =>
  Math.min(Math.max(value, lowest), highest);

/** Число между двумя: `share` говорит, насколько близко ко второму. */
export const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

/** Плавно растёт от 0 до 1, пока `value` идёт от `from` до `to`. */
export function step(from: number, to: number, value: number): number {
  const share = clamp((value - from) / (to - from));
  return share * share * (3 - 2 * share);
}
