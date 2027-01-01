/** Красный, зелёный и синий от 0 до 255. */
export type Rgb = [number, number, number];

/** Один из трёх цветов в записи вида #ee9a48, например 9a. */
const channel = /[0-9a-f]{2}/g;
const hexadecimal = 16;

export const brightest = 255;

export const readColor = (color: string): Rgb =>
  (color.match(channel) ?? []).map((value) => Number.parseInt(value, hexadecimal)) as Rgb;

/** Сдвигает цвет к другому на эту долю. */
export function blendInto(color: Rgb, other: Rgb, share: number) {
  // Картинка это миллионы точек. Обычный счёт здесь в несколько раз быстрее перебора с `entries`.
  for (let index = 0; index < other.length; index += 1) {
    const was = color[index] ?? 0;
    color[index] = was + ((other[index] ?? 0) - was) * share;
  }
}

export const clampShare = (value: number) => Math.min(1, Math.max(0, value));
