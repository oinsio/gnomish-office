import type { NumberedItem } from "./numbered-items.ts";
import { goalPrefix, isQualityId, isRequirementId, knownPrefixes, needsGoal } from "./prefixes.ts";
import type { Problem } from "./problem.ts";
import type { Change } from "./project.ts";

const placeOf = ({ file, line }: NumberedItem) => ({ file, line });

/** Цели в скобках перед текстом требования: `(G1, G2) Карточка показывает причину`. */
const goalsOf = ({ text }: NumberedItem) => text.match(/^\(([^)]+)\)/)?.[1]?.split(", ") ?? [];

/** Способ проверки требования к качеству назван словами: «Чем проверяется: замером времени». */
const hasOtherCheck = (item: NumberedItem) =>
  isQualityId(item.id) && /Чем проверяется: *[\p{L}\d`]/u.test(item.text);

function findRepeated(items: NumberedItem[]): Problem[] {
  const seen = new Map<string, NumberedItem>();
  return items.flatMap((item) => {
    const first = seen.get(item.id);
    if (!first) {
      seen.set(item.id, item);
      return [];
    }
    return {
      ...placeOf(item),
      message: `Номер ${item.id} уже занят в строке ${first.line}.`,
      advice: "Дай этой записи следующий свободный номер.",
    };
  });
}

const findUnknownPrefixes = (items: NumberedItem[]): Problem[] =>
  items
    .filter(({ prefix }) => !knownPrefixes.has(prefix))
    .map((item) => ({
      ...placeOf(item),
      message: `Префикса номера ${item.id} нет в словаре.`,
      advice: "Возьми префикс из таблицы в `.claude/rules/requirement-ids.md`.",
    }));

function findUnusedGoals(goals: NumberedItem[], requirements: NumberedItem[]): Problem[] {
  const used = new Set(requirements.flatMap(goalsOf));
  return goals
    .filter(({ id }) => !used.has(id))
    .map((goal) => ({
      ...placeOf(goal),
      message: `Цель ${goal.id} не названа ни в одном требовании.`,
      advice: `Напиши \`(${goal.id})\` у требования, которое ей служит, или убери цель.`,
    }));
}

/** Что не так с целями требования. Если всё верно, ответа нет. */
function describeWrongGoals(item: NumberedItem, known: ReadonlySet<string>): string | undefined {
  const named = goalsOf(item);
  if (named.length === 0) return `Требование ${item.id} не называет цель.`;
  const unknown = named.filter((goal) => !known.has(goal));
  if (unknown.length === 0) return;
  return `Требование ${item.id} называет цель ${unknown.join(", ")}, которой нет.`;
}

function findWrongGoals(goals: NumberedItem[], requirements: NumberedItem[]): Problem[] {
  const known = new Set(goals.map(({ id }) => id));
  return requirements.flatMap((item) => {
    const message = describeWrongGoals(item, known);
    if (!message) return [];
    const advice = `Назови цель сразу после номера: \`- **${item.id}** (G1) …\``;
    return [{ ...placeOf(item), message, advice }];
  });
}

// Requirement: tooling/requirement-links / Номера в предложении
/** Проверяет номера предложения и связь требований с целями. */
export function checkNumbers({ items }: Change): Problem[] {
  const goals = items.filter(({ prefix }) => prefix === goalPrefix);
  const requirements = items.filter(({ id }) => needsGoal(id));
  return [
    ...findRepeated(items),
    ...findUnknownPrefixes(items),
    ...findUnusedGoals(goals, requirements),
    ...findWrongGoals(goals, requirements),
  ];
}

// Requirement: tooling/requirement-links / Требования попали в спецификацию
/** Проверяет, что каждое требование изменения попало в его спецификации. */
export function checkForgotten({ name, items, specs }: Change): Problem[] {
  if (specs.length === 0) return [];
  const sources = specs
    .flatMap(({ requirements }) => requirements)
    .flatMap(({ sourceLines }) => sourceLines)
    .flatMap((line) => line.sources);
  const covered = new Set(sources.filter(({ change }) => change === name).map(({ id }) => id));
  const required = items.filter((item) => isRequirementId(item.id) && !hasOtherCheck(item));
  return required
    .filter(({ id }) => !covered.has(id))
    .map((item) => ({
      ...placeOf(item),
      message: `На ${item.id} не ссылается ни одно требование спецификаций ${name}.`,
      advice: `Опиши поведение в спецификации и добавь \`**Implements**: ${item.id} of ${name}\`.`,
    }));
}
