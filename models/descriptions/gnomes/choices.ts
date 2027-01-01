/** Чья фигура подходит гному, на которого одежду отдельно не шьют. */
export const FIGURE = { sage: "elder", jolly: "boy", blonde: "girl", brunette: "girl" } as const;

/** Причёски с распущенными волосами: они лежат на плечах. */
export const LOOSE = ["loose", "bob"];

/** Раскладка картинки: сколько клеток в ряду, сколько рядов и что нарисовано в каждой клетке. */
export type PictureLayout = { cols: number; rows: number; cells: string[] };

const irises = ["teal", "blue", "violet", "green", "hazel", "amber", "brown", "grey", "mist"];
const glasses = ["clear", "blue", "green", "violet", "yellow", "red"];

export const EYE_SHEET: PictureLayout = { cols: 5, rows: 2, cells: [...irises, "shut"] };

/** В верхнем ряду стёкла очков на глазах, в нижнем стёкла очков, поднятых на лоб. */
export const GLASS_SHEET: PictureLayout = {
  cols: glasses.length,
  rows: 2,
  cells: ["eyes", "head"].flatMap((place) => glasses.map((glass) => `${place} ${glass}`)),
};

export const KITTEN_EYES: PictureLayout = {
  cols: 3,
  rows: 3,
  cells: ["green", "amber", "blue", "copper", "lime", "grey", "yellow", "olive"],
};
