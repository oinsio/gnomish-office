import { appendFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { annaHome, type HumanComputer } from "./human-computer.ts";

const hourMs = 3_600_000;
const dayMs = 24 * hourMs;

/** Задача, которую фабрика остановила и передала человеку. */
export type Handing = { taskId: string; stage: string; reason: string };

type LineTime = { at?: Date; version?: number };

/** Файл журнала за день: `ledger-2026-01-15.jsonl`. */
const fileOfDay = (time: Date) => `ledger-${time.toISOString().slice(0, 10)}.jsonl`;

/** Журналы, в которые фабрики дописывают, что произошло с задачами. */
export function createLedgers(computer: HumanComputer) {
  // Каждая следующая строка записана на секунду позже прежней, как у настоящей фабрики.
  let lastTimeMs = Date.now() - hourMs;

  function nextTime() {
    lastTimeMs += 1000;
    return new Date(lastTimeMs);
  }

  const folderOf = (name: string) => computer.real(`${annaHome}/projects/${name}/serve/default`);

  function writeLine(name: string, line: string, time: Date) {
    mkdirSync(folderOf(name), { recursive: true });
    appendFileSync(join(folderOf(name), fileOfDay(time)), `${line}\n`);
  }

  function writeOutcome(name: string, outcome: object, { at = nextTime(), version = 1 }: LineTime) {
    const line = { version, type: "taskOutcome", startedAt: at, finishedAt: at, ...outcome };
    writeLine(name, JSON.stringify(line), at);
  }

  /** Фабрика передала задачу человеку. */
  function handOver(name: string, { taskId, stage, reason }: Handing, time: LineTime = {}) {
    writeOutcome(name, { taskId, stage, outcome: "awaitingHuman", parkReason: reason }, time);
  }

  /** Фабрика доставила задачу. */
  function deliver(name: string, taskId: string) {
    writeOutcome(name, { taskId, stage: null, outcome: "delivered", parkReason: null }, {});
  }

  const writeDamaged = (name: string) =>
    writeLine(name, '{"version":1,"type":"taskOut', nextTime());

  function remove(name: string) {
    for (const time of [new Date(), new Date(lastTimeMs)]) {
      rmSync(join(folderOf(name), fileOfDay(time)), { force: true });
    }
  }

  return {
    handOver,
    deliver,
    writeDamaged,
    remove,
    daysAgo: (days: number) => new Date(Date.now() - days * dayMs),
  };
}

export type Ledgers = ReturnType<typeof createLedgers>;
