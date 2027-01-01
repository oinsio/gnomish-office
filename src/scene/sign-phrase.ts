import { type Chance, pickByChance } from "../shared/chance.ts";

// Requirement: scene/status-sign / Две строки вывески
/** Номер одной из фраз. Каждая выпадает одинаково часто. */
export function choosePhrase(phrases: Record<string, string>, chance: Chance): number {
  const numbers = Object.keys(phrases).map(Number);
  return pickByChance(numbers, chance) ?? 1;
}
