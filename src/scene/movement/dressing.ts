import { Role } from "../../workshop/staff.ts";
import type { Appearance, SingleModelRole } from "../roles.ts";
import { type Character, PostKind } from "./character.ts";
import type { CrewLooks } from "./crew-hall.ts";
import { chooseAppearance } from "./gnome-appearances.ts";
import { dressKittens } from "./kitten-coats.ts";

type Gnome = Character & { role: SingleModelRole };
const isGnome = (character: Character): character is Gnome => character.role !== Role.kitten;

const appearancesOf = (gnomes: readonly Character[]): Appearance[] =>
  gnomes.flatMap(({ appearance }) => appearance ?? []);

/** Задача, у куба которой персонаж сейчас занят. */
const taskOf = ({ post, visit }: Character) =>
  post?.kind === PostKind.cube ? post.taskNumber : visit?.taskNumber;

/** Забирает облик прежнего гнома: того, кто занимался той же задачей, или любого той же роли. */
function takeKept(gnome: Gnome, left: Gnome[], isSame: (other: Gnome) => boolean) {
  const at = left.findIndex((other) => other.role === gnome.role && isSame(other));
  return at < 0 ? undefined : left.splice(at, 1)[0]?.appearance;
}

// Requirement: scene/crew-variety / Облик держится, пока гном в зале
/** Возвращает гномам, которых заново поставили на места, их прежние облики. */
function keepAppearances(gnomes: readonly Gnome[], previous: readonly Gnome[]) {
  const left = [...previous];
  for (const gnome of gnomes) {
    const task = taskOf(gnome);
    if (task === undefined) continue;
    gnome.appearance ??= takeKept(gnome, left, (other) => taskOf(other) === task);
  }
  for (const gnome of gnomes) gnome.appearance ??= takeKept(gnome, left, () => true);
}

/** Даёт облик каждому гному и окрас каждому котёнку, у которых их ещё нет. */
export function dressCharacters(
  characters: readonly Character[],
  looks: CrewLooks,
  previous: readonly Character[] = [],
) {
  dressKittens(characters, looks, previous);
  const { appearances: choices, chance } = looks;
  if (!choices) return;
  const gnomes = characters.filter(isGnome);
  keepAppearances(gnomes, previous.filter(isGnome));
  for (const gnome of gnomes) {
    const inHall = appearancesOf(gnomes);
    gnome.appearance ??= chooseAppearance({ choices, role: gnome.role, inHall, chance });
  }
}
