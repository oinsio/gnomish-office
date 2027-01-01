import type { Chance } from "../../shared/chance.ts";
import type { Appearance, AppearanceChoices, SingleModelRole, Trait } from "../roles.ts";

type Values = Appearance["values"];

/** Черта, для которой свой цвет модели важнее редкости. */
const hairColor = "hairColor" satisfies Trait;
const hairdo = "hairdo" satisfies Trait;

/** Сначала те, что встречаются в зале реже всего. */
const fromRarest = <Item>(items: readonly Item[], countOf: (item: Item) => number) =>
  items
    .map((item) => ({ item, count: countOf(item) }))
    .sort((first, second) => first.count - second.count);

/** Одно из самых редких. Среди равных выбирает случай. */
function pickRarest<Item>(
  items: readonly Item[],
  countOf: (item: Item) => number,
  chance: Chance,
): Item | undefined {
  const counted = fromRarest(items, countOf);
  const equal = counted.filter(({ count }) => count === counted[0]?.count);
  return equal[Math.floor(chance() * equal.length)]?.item;
}

/** То, что видно: цвет стёкол без очков, например, не виден. */
const visibleValues = ({ traits }: AppearanceChoices, { values }: Appearance) =>
  traits.map(({ trait, unseenWith }) => {
    const isUnseen = Object.entries(unseenWith).some(([other, hiding]) =>
      hiding.includes(values[other as Trait] ?? ""),
    );
    return isUnseen ? undefined : values[trait];
  });

/** Строка, которая у одинаковых с виду гномов одна и та же. */
const lookOf = (choices: AppearanceChoices, appearance: Appearance) =>
  JSON.stringify([appearance.model, ...visibleValues(choices, appearance)]);

/** Не отличить ли двух гномов друг от друга. */
export const haveSameLook = (choices: AppearanceChoices, first: Appearance, second: Appearance) =>
  lookOf(choices, first) === lookOf(choices, second);

/** Кому нужен облик и кто уже в зале. */
type Newcomer = {
  choices: AppearanceChoices;
  role: SingleModelRole;
  /** Облики гномов, которые сейчас в зале. */
  inHall: readonly Appearance[];
  chance: Chance;
};

type Model = AppearanceChoices["models"][number];

/** Значения черты, которые разрешают и роль, и модель. */
function allowedValues({ choices, role }: Newcomer, model: Model, trait: Trait) {
  const values = choices.traits.find((known) => known.trait === trait)?.values ?? [];
  const limits = [choices.outfits[role][trait], model.suits[trait]];
  return values.filter((value) => limits.every((limit) => limit?.includes(value) ?? true));
}

const countValue = (inHall: readonly Appearance[], trait: Trait) => (value: string | undefined) =>
  inHall.filter(({ values }) => values[trait] === value).length;

/**
 * Насколько причёска частая. Из равно частых чаще считается та, которую уже носит гном той же модели:
 * иначе два одинаковых лица легко получали бы одну причёску.
 */
function countHairdo(inHall: readonly Appearance[], { name }: Model) {
  const sameModel = inHall.filter(({ model }) => model === name);
  const everywhere = countValue(inHall, hairdo);
  const onSameModel = countValue(sameModel, hairdo);
  return (value: string) => everywhere(value) + onSameModel(value) / (inHall.length + 1);
}

// Requirement: scene/crew-variety / Цвет волос нового гнома
/** Свой цвет волос носит один гном каждой модели, остальных красят. */
const isOwnColorFree = ({ inHall }: Newcomer, model: Model) =>
  !inHall.some(({ model: worn, values }) => worn === model.name && values[hairColor] === undefined);

// Requirement: scene/crew-variety / Черты нового гнома
/** Самые редкие значения всех черт для гнома этой модели. */
function pickValues(newcomer: Newcomer, model: Model): Appearance {
  const { choices, inHall, chance } = newcomer;
  const values: Values = {};
  for (const { trait } of choices.traits) {
    if (trait === hairColor && isOwnColorFree(newcomer, model)) continue;
    const allowed = allowedValues(newcomer, model, trait);
    const countOf = trait === hairdo ? countHairdo(inHall, model) : countValue(inHall, trait);
    const value = pickRarest(allowed, countOf, chance);
    if (value !== undefined) values[trait] = value;
  }
  return { model: model.name, values };
}

function withoutTrait(values: Values, trait: Trait): Values {
  const { [trait]: _dropped, ...others } = values;
  return others;
}

/** Тот же облик с другим значением черты: сначала с самыми редкими. Свой цвет волос идёт последним. */
function* replaceValue(newcomer: Newcomer, model: Model, trait: Trait, { values }: Appearance) {
  const countOf = countValue(newcomer.inHall, trait);
  const others = withoutTrait(values, trait);
  for (const { item } of fromRarest(allowedValues(newcomer, model, trait), countOf)) {
    if (item !== values[trait]) yield { model: model.name, values: { ...others, [trait]: item } };
  }
  if (trait === hairColor && values[trait] !== undefined) {
    yield { model: model.name, values: others };
  }
}

type Changes = { newcomer: Newcomer; model: Model };

/** Облики, у которых изменено ровно столько черт из названных, начиная с последней. */
function* changeTraits(
  changes: Changes,
  appearance: Appearance,
  traits: readonly Trait[],
  count: number,
): Generator<Appearance> {
  if (count === 0) {
    yield appearance;
    return;
  }
  for (const [index, trait] of [...traits.entries()].reverse()) {
    for (const changed of replaceValue(changes.newcomer, changes.model, trait, appearance)) {
      yield* changeTraits(changes, changed, traits.slice(0, index), count - 1);
    }
  }
}

/** Все облики этой модели: сначала сам выбранный, потом всё более далёкие от него. */
function* listNearest(changes: Changes, appearance: Appearance): Generator<Appearance> {
  const traits = changes.newcomer.choices.traits.map(({ trait }) => trait);
  for (let count = 0; count <= traits.length; count += 1) {
    yield* changeTraits(changes, appearance, traits, count);
  }
}

// Requirement: scene/crew-variety / Облик не повторяется
/** Ближайший к выбранному облик, которого в зале нет. */
function findFree(newcomer: Newcomer, model: Model, chosen: Appearance): Appearance | undefined {
  const { choices, inHall } = newcomer;
  const taken = new Set(inHall.map((appearance) => lookOf(choices, appearance)));
  return listNearest({ newcomer, model }, chosen).find(
    (appearance) => !taken.has(lookOf(choices, appearance)),
  );
}

// Requirement: scene/crew-variety / Модель нового гнома
/** Облик гнома, который появился в зале. Его нет, если набор не назвал моделей гномов. */
export function chooseAppearance(newcomer: Newcomer): Appearance | undefined {
  const { choices, inHall, chance } = newcomer;
  const countOf = ({ name }: Model) => inHall.filter(({ model }) => model === name).length;
  const rarest = pickRarest(choices.models, countOf, chance);
  if (!rarest) return undefined;
  const chosen = pickValues(newcomer, rarest);
  const free = findFree(newcomer, rarest, chosen);
  if (free) return free;
  // У самой редкой модели всё занято, но у другой свободный облик ещё может быть.
  for (const { item } of fromRarest(choices.models, countOf)) {
    const other = item !== rarest && findFree(newcomer, item, pickValues(newcomer, item));
    if (other) return other;
  }
  return chosen;
}
