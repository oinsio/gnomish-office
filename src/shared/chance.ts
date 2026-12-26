/** Случайное число от 0 включительно до 1. Код получает случай снаружи, поэтому тест задаёт его сам. */
export type Chance = () => number;

export const systemChance: Chance = () => Math.random();
