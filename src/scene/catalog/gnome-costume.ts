import type { Appearance, AppearanceChoices, GnomeRole, Trait } from "../roles.ts";
import { fillPattern, type GnomeCrew, traitsOf, type WrittenTrait } from "./gnome-crew.ts";
import type { ActorPassport } from "./model-passport.ts";
import type { SheetCell, TintedCell } from "./picture-sheet.ts";

// Requirement: scene/gnome-appearance / Модели гномов и черты в наборе
/** Что можно выбрать гному набора. */
export const listChoices = (
  crew: GnomeCrew,
  { worker, judge, arbiter }: Record<GnomeRole, Pick<ActorPassport, "outfit">>,
): AppearanceChoices => ({
  models: Object.entries(crew.models).map(([name, { hairdos }]) => ({
    name,
    suits: crew.traits.hairdo ? { hairdo: hairdos } : {},
  })),
  traits: traitsOf(crew).map(([trait, { values, unseenWith }]) => ({ trait, values, unseenWith })),
  outfits: { worker: worker.outfit, judge: judge.outfit, arbiter: arbiter.outfit },
});

/** Что надеть на гнома: части из файлов с вещами и рисунки на них. */
export type Costume = {
  /** Название части и черта, к которой она относится. */
  worn: readonly { part: string; trait: Trait }[];
  /** Собственные части гнома, которые закрыты вещами. */
  covered: readonly string[];
  dye: string | undefined;
  /** Собственный глаз, глаз за стеклом и само стекло. */
  eyes: SheetCell | undefined;
  eyesBehindGlass: TintedCell | undefined;
  glass: SheetCell | undefined;
};

/** Совпадает ли название с образцом, в котором звёздочка заменяет любые буквы. */
function isLike(name: string, pattern: string): boolean {
  const [start = "", ...rest] = pattern.split("*");
  if (rest.length === 0) return name === pattern;
  if (!name.startsWith(start)) return false;
  let from = start.length;
  for (const piece of rest.slice(0, -1)) {
    const at = name.indexOf(piece, from);
    if (at < 0) return false;
    from = at + piece.length;
  }
  const end = rest.at(-1) ?? "";
  return name.length - end.length >= from && name.endsWith(end);
}

/** Образцы названий частей одной черты: главная часть и добавочные, которые подходят к облику. */
function listPatterns(
  { part, none, extras }: WrittenTrait,
  value: string,
  values: Appearance["values"],
): string[] {
  if (part === undefined || value === none) return [];
  const isWanted = (needed: (typeof extras)[number]["with"]) =>
    Object.entries(needed).every(([trait, allowed]) =>
      allowed.includes(values[trait as Trait] ?? ""),
    );
  const wanted = extras.filter((extra) => isWanted(extra.with));
  return [part, ...wanted.map((extra) => extra.part)];
}

/** Переводит облик в части и рисунки. */
export function describeCostume(crew: GnomeCrew, { model, values }: Appearance): Costume {
  const figure = crew.models[model]?.figure;
  const chosen = traitsOf(crew).flatMap(([trait, rules]) => {
    const value = values[trait];
    return value === undefined ? [] : [{ trait, rules, value }];
  });
  const fill = (pattern: string, value: string) =>
    fillPattern(pattern, { ...values, model, figure, value });
  const cellOf = (trait: Trait): SheetCell | undefined => {
    const { sheet, cell } = crew.traits[trait] ?? {};
    const value = values[trait];
    return sheet && cell && value !== undefined ? { sheet, name: fill(cell, value) } : undefined;
  };
  const eyes = cellOf("iris");
  const tint = crew.traits.glass?.tints[values.glass ?? ""];
  return {
    worn: chosen.flatMap(({ trait, rules, value }) => {
      const patterns = listPatterns(rules, value, values).map((pattern) => fill(pattern, value));
      return crew.shelfParts
        .filter((part) => patterns.some((pattern) => isLike(part, pattern)))
        .map((part) => ({ part, trait }));
    }),
    covered: chosen.flatMap(({ rules, value }) => rules.covers[value] ?? []),
    dye: values.hairColor,
    eyes,
    eyesBehindGlass: eyes && { ...eyes, ...(tint !== undefined && { tint }) },
    glass: cellOf("glass"),
  };
}
