import { mix, step } from "../../build/geometry/numbers.ts";

const { max, PI, sin } = Math;

/** Какую долю своей наибольшей ширины прядь имеет на этом месте: 0 у корня, 1 на кончике. */
export type WidthAlong = (share: number) => number;

const rounded: WidthAlong = (share) => sin((share * PI) / 2);
const straight: WidthAlong = (share) => share;

type PointedWidth = {
  /** Ширина у корня. */
  start: number;
  /** На каком месте прядь шире всего. */
  widest: number;
  /** Чем больше `bend`, тем дольше прядь остаётся широкой. */
  bend: number;
  /** Чем меньше `tip`, тем круглее кончик. */
  tip: number;
};

const grownThenPointed =
  ({ start, widest, bend, tip }: PointedWidth, grow: WidthAlong): WidthAlong =>
  (share) =>
    share < widest
      ? mix(start, 1, grow(share / widest))
      : max(0, 1 - ((share - widest) / (1 - widest)) ** bend) ** tip;

/** Прядь плавно расширяется от корня, а потом сходится в острый кончик. */
export const pointed = (width: PointedWidth): WidthAlong => grownThenPointed(width, rounded);

/** То же, но расширяется прядь равномерно. */
export const pointedEvenly = (width: PointedWidth): WidthAlong => grownThenPointed(width, straight);

type TaperedWidth = {
  /** Ширина у корня и место, где прядь уже набрала всю ширину. */
  start: number;
  grownAt: number;
  /** Где прядь начинает сужаться и какой ширины она на самом конце. */
  thinsFrom: number;
  end: number;
};

/** Длинная прядь распущенных волос: ровная, а к концу сходится клином. */
export const hanging: WidthAlong = (share) =>
  share < 0.12
    ? mix(0.45, 1, rounded(share / 0.12))
    : max(0, 1 - ((max(share, 0.66) - 0.66) / 0.34) ** 1.9) ** 0.85;

/** Прядь гладкого хвоста или кисточки косы: ровная, а к концу сходится клином. */
export const longTail: WidthAlong = (share) =>
  share < 0.1
    ? mix(0.6, 1, share / 0.1)
    : max(0, 1 - ((max(share, 0.6) - 0.6) / 0.4) ** 1.8) ** 0.85;

/** Звено косы: пышное посередине. */
export const plump: WidthAlong = (share) =>
  share < 0.35 ? mix(0.5, 1, rounded(share / 0.35)) : mix(1, 0.35, step(0.45, 1, share));

/** Прядь сужается к обоим концам, но кончик у неё тупой. */
export const tapered =
  ({ start, grownAt, thinsFrom, end }: TaperedWidth): WidthAlong =>
  (share) =>
    mix(start, 1, step(0, grownAt, share)) * mix(1, end, step(thinsFrom, 1, share));

/** Прядь тоньше всего на кончике и сходит на нет. */
export const vanishing =
  (tip: number): WidthAlong =>
  (share) =>
    (1 - share) ** tip;

export const even: WidthAlong = () => 1;

/** Обычная прядь: посередине широкая, как лист. */
export const leaf = pointed({ start: 0.5, widest: 0.38, bend: 1.55, tip: 0.95 });
export const lean = pointed({ start: 0.45, widest: 0.35, bend: 1.3, tip: 1.1 });
/** Длинная прядь хвоста или у лица. */
export const drawn = pointed({ start: 0.5, widest: 0.16, bend: 2.6, tip: 0.82 });
/** Тонкая прядь распущенных волос. */
export const fine = pointedEvenly({ start: 0.4, widest: 0.15, bend: 2.4, tip: 0.9 });
/** Гладкая прядь: там, где волосы сходятся, она узкая. */
export const smooth = tapered({ start: 0.6, grownAt: 0.2, thinsFrom: 0.62, end: 0.4 });
/** Тонкая прядь гладкой причёски. */
export const smoothFine = tapered({ start: 0.4, grownAt: 0.15, thinsFrom: 0.7, end: 0.3 });
/** Прядь, которая начинается у края волос острым кончиком: тупые концы лежали бы ступеньками. */
export const tuft = tapered({ start: 0.1, grownAt: 0.24, thinsFrom: 0.62, end: 0.4 });
