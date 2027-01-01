import type { Chance } from "../../shared/chance.ts";
import { Role } from "../../workshop/staff.ts";
import type { Character } from "./character.ts";

/** Какие окрасы есть у котят и кому из них приходить первыми. */
export type CoatChoice = {
  /** Коды окрасов выбранного набора. Хотя бы один есть всегда. */
  coats: readonly string[];
  /** Очередь окрасов, которую поставил человек. */
  coatOrder: readonly string[];
  /** Случай от нуля до единицы. */
  chance: Chance;
};

// Requirement: scene/kitten-coats / Окрас нового котёнка
// Requirement: scene/kitten-coats / Очередь называет чужой окрас
/** Окрас для нового котёнка, когда в цехе уже есть котята этих окрасов. */
function chooseCoat(
  { coats, coatOrder, chance }: CoatChoice,
  worn: ReadonlySet<string | undefined>,
) {
  const free = coats.filter((coat) => !worn.has(coat));
  const first = coatOrder.find((coat) => free.includes(coat));
  if (first !== undefined) return first;
  const choices = free.length > 0 ? free : coats;
  return choices[Math.floor(chance() * choices.length)];
}

const isKitten = ({ role }: Character) => role === Role.kitten;

/** Окрасы котят, которые сейчас в цехе. */
const wornCoats = (characters: readonly Character[]) =>
  characters.filter(isKitten).map(({ coat }) => coat);

/** Даёт окрас каждому котёнку, у которого его ещё нет. Сначала раздаёт окрасы прежних котят. */
export function dressKittens(
  characters: readonly Character[],
  choice: CoatChoice,
  previous: readonly Character[] = [],
) {
  const left = wornCoats(previous);
  for (const kitten of characters.filter(isKitten)) {
    kitten.coat ??= left.shift() ?? chooseCoat(choice, new Set(wornCoats(characters)));
  }
}
