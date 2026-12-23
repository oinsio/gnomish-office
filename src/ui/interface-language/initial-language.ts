import type { Locale } from "./locale.ts";

export const fallbackLanguage = "en";

/** Что известно о желании человека: его прежний выбор и языки из настроек браузера или системы. */
export type LanguageWishes = { chosen?: string | undefined; preferred: readonly string[] };

// Requirement: ui/interface-language / Язык при открытии
/** Прежний выбор, иначе первый подходящий язык из настроек, иначе английский. */
export function pickInitialLanguage(
  { chosen, preferred }: LanguageWishes,
  locales: readonly Locale[],
): string {
  const known = new Set(locales.map(({ code }) => code));
  // Для `ru-RU` подходит и `ru`, поэтому за каждым языком стоит он сам без страны.
  const candidates = preferred.flatMap((tag) => [tag, tag.split("-")[0] ?? tag]);
  return [chosen, ...candidates].find((code) => code && known.has(code)) ?? fallbackLanguage;
}
