import { z } from "zod";
import { repeatedIn } from "../../shared/repeated-values.ts";
import { type Trait, traits } from "../roles.ts";
import { colorSchema } from "./coat-paint.ts";
import { hairSchema } from "./hair-strands.ts";
import type { ActorPassport } from "./model-passport.ts";
import { type BuiltModels, findBuilt, type ModelSource } from "./model-source.ts";
import { sheetSchema } from "./picture-sheet.ts";

/** Русские имена черт для сообщений проверок. */
const traitNames: Record<Trait, string> = {
  hairdo: "причёска",
  hairColor: "цвет волос",
  goggles: "очки",
  glass: "цвет стёкол",
  iris: "цвет глаз",
  shirt: "рубашка",
  apron: "фартук",
  back: "вещь за спиной",
  gloves: "перчатки",
  boots: "ботинки",
};

const valuesByTrait = z.partialRecord(z.enum(traits), z.array(z.string()));

const extraSchema = z.strictObject({
  part: z.string(),
  /** С какими значениями других черт эта часть видна. */
  with: valuesByTrait.default({}),
});

const traitSchema = z.strictObject({
  values: z.array(z.string().min(1)).min(1),
  /** Значение, которое говорит, что вещи нет. */
  none: z.string().optional(),
  /**
   * Образец названия части, например `Shirt-{value}-{figure}`. Кроме значения, фигуры и модели, в
   * скобках можно назвать другую черту. Звёздочка заменяет любые буквы.
   */
  part: z.string().optional(),
  /** Части, которые добавляются к главной, если они есть в файле. */
  extras: z.array(extraSchema).default([]),
  /** Части самого гнома, которые закрывает вещь этого значения. */
  covers: z.record(z.string(), z.array(z.string())).default({}),
  /** Со значениями каких черт эту черту не видно. */
  unseenWith: valuesByTrait.default({}),
  /** Общая картинка с рисунками значений и образец названия рисунка. */
  sheet: sheetSchema.optional(),
  cell: z.string().default("{value}"),
  /** Какой цвет значение придаёт тому, что видно сквозь него. */
  tints: z.record(z.string(), colorSchema).default({}),
});
export type WrittenTrait = z.infer<typeof traitSchema>;

const modelSchema = z.strictObject({
  /** Фигура, по которой сшиты вещи. */
  figure: z.string(),
  hairdos: z.array(z.string()),
});

/** Какие части и материалы самого гнома красит и меняет облик. */
const bodySchema = z.strictObject({
  materials: z.strictObject({ hair: z.string(), eyes: z.string(), glass: z.string() }),
  /** Волосы и брови, глаза и голова, на которой нарисованы корни волос. */
  hair: z.string(),
  eyes: z.string(),
  head: z.string(),
  /** Цвет кожи на картинке головы. По нему корни волос отличаются от лица. */
  skin: colorSchema,
});

export const crewSchema = z.strictObject({
  /** Готовые модели с вещами и причёсками. */
  shelves: z.array(z.string()).default([]),
  models: z.record(z.string(), modelSchema).default({}),
  traits: z.partialRecord(z.enum(traits), traitSchema).default({}),
  body: bodySchema.optional(),
  strands: hairSchema.optional(),
});
type WrittenCrew = z.infer<typeof crewSchema>;

/** Модель гнома: файл, фигура и причёски, которые ей подходят. */
type GnomeModel = ModelSource & z.infer<typeof modelSchema>;

/** Гномы набора: их модели, черты облика и файлы с вещами. */
export type GnomeCrew = Omit<WrittenCrew, "models" | "shelves"> & {
  models: Record<string, GnomeModel>;
  shelves: ModelSource[];
  /** Все части, которые лежат в файлах с вещами и причёсками. */
  shelfParts: readonly string[];
};

/** Черты набора по порядку, в котором гном их получает. */
export const traitsOf = (crew: Pick<WrittenCrew, "traits">): [Trait, WrittenTrait][] =>
  traits.flatMap((trait): [Trait, WrittenTrait][] => {
    const written = crew.traits[trait];
    return written ? [[trait, written]] : [];
  });

/** Подставляет в образец значения: `Shirt-{value}-{figure}` становится `Shirt-knit-elder`. */
export const fillPattern = (pattern: string, words: Partial<Record<string, string>>) =>
  pattern.replace(/\{(\w+)\}/g, (_whole, word: string) => words[word] ?? "");

/** Черта, значения которой подходят не всякой модели. */
const fittedTrait = "hairdo" satisfies Trait;

/** Каким моделям гномов можно дать это значение черты. */
const modelsWearing = ({ models }: WrittenCrew, trait: Trait, value: string) =>
  Object.entries(models).filter(
    ([, { hairdos }]) => trait !== fittedTrait || hairdos.includes(value),
  );

/** Значения, для которых в файлах с вещами нет части. */
function findPartGaps(crew: WrittenCrew, shelfParts: readonly string[]): string[] {
  return traitsOf(crew).flatMap(([trait, { values, none, part }]) => {
    if (part === undefined) return [];
    return values
      .filter((value) => value !== none)
      .flatMap((value) => {
        const without = modelsWearing(crew, trait, value)
          .filter(([model, { figure }]) => {
            const name = fillPattern(part, { value, model, figure });
            return !shelfParts.includes(name);
          })
          .map(([model]) => model);
        const named = `у черты «${traitNames[trait]}» для значения ${value}`;
        return without.length > 0 ? [`${named} нет части у моделей ${without.join(", ")}`] : [];
      });
  });
}

/** Рисунки, которых нет на общей картинке. Рисунок может зависеть и от другой черты. */
function findPictureGaps(crew: WrittenCrew): string[] {
  return traitsOf(crew).flatMap(([trait, { values, sheet, cell }]) => {
    if (!sheet) return [];
    const drawn = sheet.flat();
    return values
      .filter((value) => {
        const wanted = fillPattern(cell, { value });
        return !drawn.some((name) => name === wanted || name.endsWith(wanted));
      })
      .map((value) => `у черты «${traitNames[trait]}» нет рисунка для значения ${value}`);
  });
}

/** Готовые модели гномов и вещей, которые взять нельзя. */
const findModelGaps = ({ models, shelves }: WrittenCrew, built: BuiltModels): string[] =>
  [...Object.keys(models), ...shelves].flatMap((name) => {
    const found = findBuilt(name, built);
    return "gap" in found ? [found.gap] : [];
  });

/** Модели без причёсок и модели, которые называют незнакомую причёску. */
function findHairdoGaps({ models, traits: { hairdo } }: WrittenCrew): string[] {
  if (!hairdo) return [];
  return Object.entries(models).flatMap(([model, { hairdos }]) => {
    const unknown = hairdos.filter((value) => !hairdo.values.includes(value));
    return [
      ...(hairdos.length === 0 ? [`модели ${model} не подходит ни одна причёска`] : []),
      ...unknown.map((value) => `модель ${model} называет причёску ${value}, а её нет в наборе`),
    ];
  });
}

const findRepeats = (crew: WrittenCrew) =>
  traitsOf(crew).flatMap(([trait, { values }]) =>
    repeatedIn(values).map(
      (value) => `у черты «${traitNames[trait]}» значение ${value} названо дважды`,
    ),
  );

// Requirement: scene/gnome-appearance / Набор назвал то, чего нет в моделях
/** Собирает гномов набора и называет всё, чего в них не хватает. */
export function readCrew(crew: WrittenCrew, built: BuiltModels) {
  const shelfParts = crew.shelves.flatMap((name) => built[name]?.parts ?? []);
  const sourceOf = (name: string) => findBuilt(name, built) as ModelSource;
  const gaps = [
    ...findModelGaps(crew, built),
    ...findHairdoGaps(crew),
    ...findRepeats(crew),
    ...findPartGaps(crew, shelfParts),
    ...findPictureGaps(crew),
  ];
  const models = Object.fromEntries(
    Object.entries(crew.models).map(([name, model]) => [name, { ...model, ...sourceOf(name) }]),
  );
  const read: GnomeCrew = { ...crew, models, shelves: crew.shelves.map(sourceOf), shelfParts };
  return { crew: read, gaps };
}

const isTrait = (name: string): name is Trait => (traits as readonly string[]).includes(name);

/** Русское имя черты. Незнакомое имя остаётся как есть. */
const nameOf = (trait: string) => (isTrait(trait) ? traitNames[trait] : trait);

/** Что не так с вещами роли: они называют только то, что есть в наборе. */
export function findOutfitGaps(
  outfit: ActorPassport["outfit"],
  { traits: known }: Pick<WrittenCrew, "traits">,
): string[] {
  return Object.entries(outfit).flatMap(([trait, allowed]) => {
    const values = isTrait(trait) ? known[trait]?.values : undefined;
    if (!values) return [`называет черту «${nameOf(trait)}», а её нет в наборе`];
    if (allowed.length === 0) return [`не оставляет черте «${nameOf(trait)}» ни одного значения`];
    return allowed
      .filter((value) => !values.includes(value))
      .map((value) => `называет у черты «${nameOf(trait)}» значение ${value}, а его нет в наборе`);
  });
}
