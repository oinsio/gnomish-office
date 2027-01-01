import { changeJson, changePassports, type SourceEdit, setFileOf } from "./model-set-files.ts";

/** Слова сценария о чертах облика и их имена в наборе. Незнакомое слово остаётся как есть. */
const traitNames: Record<string, string> = {
  ботинки: "boots",
  рубашка: "shirt",
  фартук: "apron",
  причёска: "hairdo",
};
const traitOf = (name: string) => traitNames[name] ?? name;

/** Слова сценария о группах сменных частей. */
const groupNames: Record<string, string> = {
  "левая ладонь": "leftHand",
  "правая ладонь": "rightHand",
};
const groupOf = (name: string) => groupNames[name] ?? name;

type Crew = {
  models: Record<string, { figure: string; hairdos: string[] }>;
  traits: Record<string, { values: string[] }>;
};
type Worn = { outfit?: Record<string, string[]> };
type Moved = {
  switches?: Record<string, string[]>;
  motions?: Record<string, { motion: string; parts?: Record<string, string> }[]>;
};

/** Меняет раздел набора о гномах. */
const changeCrew =
  (set: string, change: (crew: Crew) => void): SourceEdit =>
  (root) =>
    changeJson<{ gnomes?: Crew }>(setFileOf(root, set), ({ gnomes }) => {
      if (!gnomes) throw new Error(`В наборе ${set} нет раздела о гномах`);
      change(gnomes);
    });

export const addGnomeModel = (set: string, model: string) =>
  changeCrew(set, ({ models }) => {
    models[model] = { figure: "boy", hairdos: ["crop"] };
  });

export const addTraitValue = (set: string, trait: string, value: string) =>
  changeCrew(set, ({ traits }) => {
    traits[traitOf(trait)]?.values.push(value);
  });

export const removeHairdos = (set: string, model: string) =>
  changeCrew(set, ({ models }) => {
    Object.assign(models[model] ?? {}, { hairdos: [] });
  });

/** Разрешает роли только эти значения черты. */
export const changeOutfit = (
  { set, role }: { set: string; role: string },
  trait: string,
  values: string[],
) =>
  changePassports(set, role, (group, name) => {
    const passport = group[name] as Worn | undefined;
    if (passport) passport.outfit = { ...passport.outfit, [traitOf(trait)]: values };
  });

/** Меняет сменные части и движения персонажа. */
const changeMoved = (set: string, role: string, change: (passport: Moved) => void) =>
  changePassports(set, role, (group, name) => {
    change((group[name] ?? {}) as Moved);
  });

/** Дописывает движению действия «нести куб» часть группы. */
export const nameCarryPart = (set: string, role: string, group: string, part: string) =>
  changeMoved(set, role, ({ motions }) => {
    const [carry] = motions?.carryCube ?? [];
    if (!carry) throw new Error(`В наборе ${set} роль ${role} не умеет нести куб`);
    carry.parts = { ...carry.parts, [groupOf(group)]: part };
  });

export const addSwitchPart = (set: string, role: string, groups: string[], part: string) =>
  changeMoved(set, role, ({ switches }) => {
    for (const group of groups) {
      const parts = switches?.[groupOf(group)];
      if (!parts) throw new Error(`В наборе ${set} у роли ${role} нет группы ${group}`);
      if (!parts.includes(part)) parts.push(part);
    }
  });
