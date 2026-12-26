import { compareNames } from "../shared/alphabet.ts";
import { buildModelSet, type ModelSet } from "./catalog/model-set.ts";
import { setFolders } from "./catalog/repository-sets.ts";

export type { ModelSet };

/** Набор, который показан, пока человек не выбрал другой. */
export const usualSetCode = "gnomes";

const nameOf = ({ texts }: ModelSet) => texts.en.name ?? "";

/** Обычный набор стоит первым, остальные по английскому названию. */
export function orderSets(sets: readonly ModelSet[]): ModelSet[] {
  const byName = [...sets].sort((first, second) => compareNames(nameOf(first), nameOf(second)));
  const isUsual = ({ code }: ModelSet) => code === usualSetCode;
  return [...byName.filter(isUsual), ...byName.filter((set) => !isUsual(set))];
}

/** Все наборы приложения. */
export const modelSets = orderSets(setFolders.map(buildModelSet));

/** Набор с этим кодом. Если его больше нет, показан обычный. */
export function findModelSet(code: string): ModelSet {
  const found = modelSets.find((set) => set.code === code) ?? modelSets[0];
  if (!found) throw new Error("В приложении нет ни одного набора моделей");
  return found;
}
