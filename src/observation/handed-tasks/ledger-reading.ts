import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { HandedTask } from "../../workshop/handed-task.ts";
import type { Factory } from "../contract.ts";
import { translateRoundLine } from "../finished-rounds/round-format.ts";
import { instanceFolder, isLedgerFile } from "../folder-reading/factory-home-layout.ts";
import { followFile, orNothing } from "../folder-reading/followed-file.ts";
import { rememberReading } from "../folder-reading/limited-reading.ts";
import type { ObservedWork } from "../observed-work/observed-work.ts";
import { createHandedTasks } from "./handed-tasks.ts";
import { translateLedgerLine } from "./ledger-format.ts";

// shortcut: первый раз журнал читается целиком, переделать, когда журнал одной фабрики станет больше 50 МБ
/** Читает все файлы журнала в папке одной фабрики, а потом только то, что в них добавилось. */
function followLedger(folder: string, work: ObservedWork) {
  const handed = createHandedTasks();
  const files = new Map<string, () => Promise<void>>();

  function acceptLine(line: string) {
    const outcome = translateLedgerLine(line);
    if (outcome) {
      handed.accept(outcome);
      work.endWork(outcome.taskNumber, outcome.finishedAt);
    }
    const round = translateRoundLine(line);
    if (round) work.accept(round);
  }

  function fileReading(name: string) {
    const reading = files.get(name) ?? followFile(join(folder, name), acceptLine);
    files.set(name, reading);
    return reading;
  }

  return async (): Promise<HandedTask[]> => {
    const names = (await orNothing(readdir(folder))) ?? [];
    for (const name of names.filter(isLedgerFile).sort()) await orNothing(fileReading(name)());
    return handed.list();
  };
}

// Requirement: observation/handed-tasks / Журнал не читается
// Requirement: observation/handed-tasks / Свежесть переданных задач
// Requirement: observation/finished-rounds / Свежесть законченных кругов
/** Узнаёт из журнала фабрики, какие задачи она передала человеку и какие круги закончились. */
export function createLedgerReading(workOf: (factory: Factory) => ObservedWork) {
  const ledgers = new Map<string, () => Promise<HandedTask[]>>();
  const read = rememberReading(
    (folder: string) => ledgers.get(folder)?.() ?? Promise.resolve([]),
    [],
  );
  return (factory: Factory): Promise<HandedTask[]> => {
    const folder = instanceFolder(factory);
    if (!ledgers.has(folder)) ledgers.set(folder, followLedger(folder, workOf(factory)));
    return read(folder);
  };
}
