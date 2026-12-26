import { Daytime } from "./scene-order.ts";

/** Цвета акцента. Новый добавляется строкой здесь. */
export const accentColors = {
  orange: "#ff7a2f",
  gold: "#f2b01e",
  teal: "#2fb8a6",
  violet: "#a07bf0",
} as const;

/** Что светит за окнами. */
export const luminaryOf = (daytime: Daytime) => (daytime === Daytime.night ? "moon" : "sun");
