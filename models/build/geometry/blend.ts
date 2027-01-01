const { abs, max, min } = Math;

/** Соединяет два тела. `width` говорит, насколько широк плавный переход. */
export function smin(a: number, b: number, width: number): number {
  const share = max(width - abs(a - b), 0) / width;
  return min(a, b) - share * share * width * 0.25;
}

/** Оставляет общую часть двух тел с плавным переходом. */
export const smax = (a: number, b: number, width: number): number => -smin(-a, -b, width);

/** Вырезает из тела `a` тело `b`. */
export const cut = (a: number, b: number, width = 0.01): number => smax(a, -b, width);
