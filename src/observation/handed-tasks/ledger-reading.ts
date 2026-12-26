import { open, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { HandedTask } from "../../workshop/handed-task.ts";
import type { Factory } from "../contract.ts";
import { instanceFolder, isLedgerFile } from "../folder-reading/factory-home-layout.ts";
import { rememberReading } from "../folder-reading/limited-reading.ts";
import { createHandedTasks } from "./handed-tasks.ts";
import { translateLedgerLine } from "./ledger-format.ts";

const lineEnd = "\n";

/** Файл, которого нет или который нельзя прочитать, остальным не мешает. */
async function orNothing<Answer>(reading: Promise<Answer>): Promise<Answer | undefined> {
  try {
    return await reading;
  } catch {
    return undefined;
  }
}

/** Всё, что записано в файле, начиная с этого байта. */
async function readFrom(path: string, start: number): Promise<Buffer> {
  const file = await open(path);
  try {
    const { size } = await file.stat();
    const { buffer, bytesRead } = await file.read({
      buffer: Buffer.alloc(size - start),
      position: start,
    });
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

/** Читает файл по мере того, как его дописывают. Каждую строку отдаёт один раз и только целиком. */
function followFile(path: string, accept: (line: string) => void) {
  let readBytes = 0;

  return async () => {
    const added = await readFrom(path, readBytes);
    const wholeLines = added.subarray(0, added.lastIndexOf(lineEnd) + 1);
    readBytes += wholeLines.length;
    wholeLines.toString("utf8").split(lineEnd).forEach(accept);
  };
}

// shortcut: первый раз журнал читается целиком, переделать, когда журнал одной фабрики станет больше 50 МБ
/** Читает все файлы журнала в папке одной фабрики, а потом только то, что в них добавилось. */
function followLedger(folder: string) {
  const handed = createHandedTasks();
  const files = new Map<string, () => Promise<void>>();

  function acceptLine(line: string) {
    const outcome = translateLedgerLine(line);
    if (outcome) handed.accept(outcome);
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
/** Узнаёт из журнала фабрики, какие задачи она передала человеку. */
export function createLedgerReading() {
  const ledgers = new Map<string, () => Promise<HandedTask[]>>();

  const read = rememberReading((folder: string) => {
    const reading = ledgers.get(folder) ?? followLedger(folder);
    ledgers.set(folder, reading);
    return reading();
  }, []);
  return (factory: Factory): Promise<HandedTask[]> => read(instanceFolder(factory));
}
