import { globSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Part } from "../scenarios/part.ts";
import { type BrowserTest, readTests } from "./browser-results.ts";

/** Сюда каждая часть проверки в браузере кладёт свои результаты. */
const partsFolder = ".features-gen/parts";

/** Имя файла называет и часть, и их число. Поэтому итог знает, каких результатов нет. */
const fileName = ({ number, total }: Part) => `${number}-of-${total}.json`;
/** Например: `2-of-4.json`. */
const writtenName = /^\d+-of-(\d+)\.json$/;

export const partFile = (part: Part) => join(partsFolder, fileName(part));

const listResults = (folder: string) => globSync("*.json", { cwd: folder });
/** Число частей из имени файла. У постороннего файла оно равно нулю. */
const totalIn = (name: string) => Number(name.match(writtenName)?.[1] ?? 0);

/** Убирает то, что итог частей принял бы за новое: прежние результаты этой части и другого деления. */
export function forgetOldResults(part: Part, folder = partsFolder) {
  const isOld = (name: string) => name === fileName(part) || totalIn(name) !== part.total;
  for (const name of listResults(folder).filter(isOld)) rmSync(join(folder, name));
}

type PartResults = {
  /** Сколько частей было. Если ни одного файла нет, частей ноль. */
  total: number;
  tests: BrowserTest[];
  /** Номера частей, результаты которых не нашлись или не читаются. */
  lost: number[];
};

/** Тесты одной части. Файл, записанный наполовину, ничем не лучше потерянного. */
function readPartTests(file: string): BrowserTest[] | undefined {
  try {
    return readTests(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return undefined;
  }
}

/** Собирает результаты всех частей. */
export function readParts(folder = partsFolder): PartResults {
  // Число частей называет каждый файл, поэтому хватит любого.
  const total = listResults(folder).map(totalIn).find(Boolean) ?? 0;
  const parts = Array.from({ length: total }, (_, index) => {
    const number = index + 1;
    return { number, tests: readPartTests(join(folder, fileName({ number, total }))) };
  });
  return {
    total,
    tests: parts.flatMap(({ tests }) => tests ?? []),
    lost: parts.filter(({ tests }) => !tests).map(({ number }) => number),
  };
}

const describeFailed = ({ name, scenario }: BrowserTest) =>
  `Упал ${scenario ? "сценарий" : "тест"}: ${name}\n`;

function describeLost({ total, lost }: PartResults): string[] {
  if (total === 0) return ["Нет результатов ни одной части. Причину ищи в журналах частей\n"];
  return lost.map(
    (number) => `Нет результатов части ${number} из ${total}. Причину ищи в журнале этой части\n`,
  );
}

// Requirement: tooling/check-layers / Итог частей
/** Говорит, прошла ли проверка в браузере целиком, и называет всё, что этому помешало. */
export function describeParts(results: PartResults) {
  const failed = results.tests.filter(({ isFailed }) => isFailed).map(describeFailed);
  // Сценарий с таблицей падает столько раз, сколько упало её строк, а назвать его нужно один раз.
  const troubles = [...new Set(failed), ...describeLost(results)];
  return { passed: troubles.length === 0, text: troubles.join("") };
}
