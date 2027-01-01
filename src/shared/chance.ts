/** Случайное число от 0 включительно до 1. Код получает случай снаружи, поэтому тест задаёт его сам. */
export type Chance = () => number;

export const systemChance: Chance = () => Math.random();

/** Одно из значений. Каждое выпадает одинаково часто. Из пустого списка выбрать нечего. */
export const pickByChance = <Item>(items: readonly Item[], chance: Chance): Item | undefined =>
  items[Math.floor(chance() * items.length)];
