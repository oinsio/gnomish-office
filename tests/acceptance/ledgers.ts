import { appendFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { annaHome, type HumanComputer } from "./human-computer.ts";
import type { JournalTimes, WrittenWork } from "./journal-times.ts";

const dayMs = 86_400_000;

/** Задача, которую фабрика остановила и передала человеку. `null`, если причина не записана. */
export type Handing = { taskId: string; stage: string; reason: string | null };

type LineTime = { at?: Date; version?: number };

/** Файл журнала за день: `ledger-2026-01-15.jsonl`. */
const fileOfDay = (time: Date) => `ledger-${time.toISOString().slice(0, 10)}.jsonl`;

/** Журналы, в которые фабрики дописывают, что произошло с задачами. */
export function createLedgers(computer: HumanComputer, times: JournalTimes) {
  const folderOf = (name: string) => computer.real(`${annaHome}/projects/${name}/serve/default`);

  function writeLine(name: string, line: string, time: Date) {
    mkdirSync(folderOf(name), { recursive: true });
    appendFileSync(join(folderOf(name), fileOfDay(time)), `${line}\n`);
  }

  function writeOutcome(
    name: string,
    outcome: object,
    { at = times.next(), version = 1 }: LineTime,
  ) {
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

  function writeRound(name: string, work: WrittenWork, round: object, at: Date) {
    const line = { version: 1, type: "roundOutcome", at, ...work, status: "completed", ...round };
    writeLine(name, JSON.stringify(line), at);
  }

  /** Круг работы гнома закончился. Поля, которые в записи не такие, как обычно, названы отдельно. */
  const finishWork = (name: string, work: WrittenWork, changed: object = {}) =>
    writeRound(name, work, { executor: "claude", role: "transform", ...changed }, times.next());

  function finishCheck(name: string, work: WrittenWork, check: number) {
    const round = { executor: "shell@built-in", role: "verdict", check, severity: "blocking" };
    writeRound(name, work, round, times.ofFinishedCheck(work));
  }

  const writeDamaged = (name: string) =>
    writeLine(name, '{"version":1,"type":"taskOut', times.next());

  function remove(name: string) {
    for (const time of [new Date(), times.last()]) {
      rmSync(join(folderOf(name), fileOfDay(time)), { force: true });
    }
  }

  return {
    handOver,
    deliver,
    finishWork,
    finishCheck,
    writeDamaged,
    remove,
    daysAgo: (days: number) => new Date(Date.now() - days * dayMs),
  };
}

export type Ledgers = ReturnType<typeof createLedgers>;
