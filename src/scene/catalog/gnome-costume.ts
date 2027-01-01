import type { Appearance, AppearanceChoices, SingleModelRole, Trait } from "../roles.ts";
import { fillPattern, type GnomeCrew, traitsOf } from "./gnome-crew.ts";
import type { ActorPassport } from "./model-passport.ts";
import type { SheetCell } from "./picture-sheet.ts";

// Requirement: scene/gnome-appearance / Модели гномов и черты в наборе
/** Что можно выбрать гному набора. */
export const listChoices = (
  crew: GnomeCrew,
  { worker, judge, arbiter }: Record<SingleModelRole, Pick<ActorPassport, "outfit">>,
): AppearanceChoices => ({
  models: Object.entries(crew.models).map(([name, { hairdos }]) => ({
    name,
    suits: crew.traits.hairdo ? { hairdo: hairdos } : {},
  })),
  traits: traitsOf(crew).map(([trait, { values, unseenWith }]) => ({ trait, values, unseenWith })),
  outfits: { worker: worker.outfit, judge: judge.outfit, arbiter: arbiter.outfit },
});

/** Рисунок с общей картинки и цвет, в который он окрашен. */
type TintedCell = SheetCell & { tint?: string };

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

/** Переводит облик в части и рисунки. */
export function describeCostume(crew: GnomeCrew, { model, values }: Appearance): Costume {
  const figure = crew.models[model]?.figure;
  const written = traitsOf(crew).flatMap(([trait, rules]) => {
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
    worn: written.flatMap(({ trait, rules: { part, none, extras }, value }) => {
      if (part === undefined || value === none) return [];
      const wanted = extras.filter((extra) =>
        Object.entries(extra.with).every(([other, allowed]) =>
          allowed.includes(values[other as Trait] ?? ""),
        ),
      );
      const patterns = [part, ...wanted.map((extra) => extra.part)];
      const filled = patterns.map((pattern) => fill(pattern, value));
      return crew.shelfParts
        .filter((name) => filled.some((pattern) => isLike(name, pattern)))
        .map((name) => ({ part: name, trait }));
    }),
    covered: written.flatMap(({ rules, value }) => rules.covers[value] ?? []),
    dye: values.hairColor,
    eyes,
    eyesBehindGlass: eyes && { ...eyes, ...(tint !== undefined && { tint }) },
    glass: cellOf("glass"),
  };
}
