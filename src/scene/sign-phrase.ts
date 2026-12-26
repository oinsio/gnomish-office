import type { Chance } from "../shared/chance.ts";

// Requirement: scene/status-sign / Две строки вывески
/** Номер одной из фраз. Каждая выпадает одинаково часто. */
export function choosePhrase(phrases: Record<string, string>, chance: Chance): number {
  const numbers = Object.keys(phrases).map(Number);
  return numbers[Math.floor(chance() * numbers.length)] ?? 1;
}
