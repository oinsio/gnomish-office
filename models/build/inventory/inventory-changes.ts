import type { ModelInventory, ModelRecord } from "./inventory.ts";

type Named = Record<string, string>;

/** Слова о части, движении и картинке: изменилась, появилась, пропала. */
const kinds = [
  { of: "parts", words: ["изменилась часть", "появилась часть", "пропала часть"] },
  { of: "motions", words: ["изменилось движение", "появилось движение", "пропало движение"] },
  { of: "pictures", words: ["изменилась картинка", "появилась картинка", "пропала картинка"] },
] as const;

function compareNamed(
  before: Named,
  after: Named,
  [changed, appeared, gone]: readonly [string, string, string],
): string[] {
  const known = Object.keys(after).flatMap((name) => {
    if (!(name in before)) return [`${appeared} ${name}`];
    return before[name] === after[name] ? [] : [`${changed} ${name}`];
  });
  const lost = Object.keys(before).filter((name) => !(name in after));
  return [...known, ...lost.map((name) => `${gone} ${name}`)];
}

function compareAbout(before: ModelRecord, after: ModelRecord): string[] {
  const facts: [string, unknown, unknown][] = [
    ["изменилось название", before.title, after.title],
    ["изменилась лицензия", before.license, after.license],
    ["изменился источник", before.origin?.name, after.origin?.name],
    ["изменилась лицензия источника", before.origin?.license, after.origin?.license],
  ];
  return facts.flatMap(([words, old, current]) => (old === current ? [] : [words]));
}

function compareRecords(before: ModelRecord, after: ModelRecord): string[] {
  const changes = [
    ...compareAbout(before, after),
    ...kinds.flatMap(({ of, words }) => compareNamed(before[of], after[of], words)),
  ];
  if (changes.length > 0 || before.file === after.file) return changes;
  // Так бывает, когда изменились кости или свойства материалов: опись их не перечисляет.
  return ["файл стал другим, а части, движения и картинки прежние"];
}

/** Говорит, чем собранные модели отличаются от прежних. */
// Requirement: models/model-inventory / Что изменилось в модели
export function describeChanges(before: ModelInventory, built: ModelInventory): string[] {
  const changes = Object.entries(built).flatMap(([model, record]) => {
    const known = before[model];
    const found = known ? compareRecords(known, record) : ["новая модель"];
    return found.map((change) => `${model}: ${change}`);
  });
  return changes.length > 0 ? changes : ["Модели не изменились"];
}
