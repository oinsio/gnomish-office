import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { annaHome, type HumanComputer } from "./human-computer.ts";

/** Как часто работающая фабрика обновляет снимок, пока сценарий не скажет, что она замолчала. */
const rewritePeriodMs = 300;

type Snapshot = {
  state: string;
  /** Возраст снимка. Без него снимок записан сейчас и один раз. */
  ageSeconds?: number;
  intervalSeconds?: number;
  version?: number;
};

/** «Записан 0 секунд назад» означает, что фабрика работает прямо сейчас и пишет дальше. */
const isWrittenConstantly = ({ ageSeconds }: Snapshot) => ageSeconds === 0;

const describeTask = (taskId: string) => ({
  taskId,
  stage: "implement",
  attempt: 1,
  since: "2026-01-15T12:00:00Z",
});

/** Снимки, которые фабрики записывают о себе. */
export function createSnapshots(computer: HumanComputer) {
  const rewriting = new Map<string, NodeJS.Timeout>();
  const lastWritten = new Map<string, Date>();
  const tasks = new Map<string, string[]>();

  const tasksOf = (name: string) => tasks.get(name) ?? [];
  const writtenAt = (name: string) => lastWritten.get(name);

  const snapshotFile = (name: string) =>
    computer.real(`${annaHome}/projects/${name}/serve/default/snapshot.json`);

  /** Фабрика заменяет снимок целиком, поэтому половину файла никто не увидит. */
  function replaceFile(name: string, content: string) {
    const file = snapshotFile(name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, content);
    renameSync(`${file}.tmp`, file);
  }

  function writeOnce(name: string, snapshot: Snapshot) {
    const { state, ageSeconds = 0, intervalSeconds = 30, version = 1 } = snapshot;
    const time = new Date(Date.now() - ageSeconds * 1000);
    lastWritten.set(name, time);
    const content = {
      version,
      writtenAt: time,
      intervalSeconds,
      lifecycle: { state, reason: null },
      slots: { capacity: 1, entries: tasksOf(name).map(describeTask) },
    };
    replaceFile(name, JSON.stringify(content));
  }

  function keepWriting(name: string, snapshot: Snapshot) {
    const timer = setInterval(() => writeOnce(name, snapshot), rewritePeriodMs);
    rewriting.set(name, timer);
  }

  function stopWriting(name: string) {
    clearInterval(rewriting.get(name));
    rewriting.delete(name);
  }

  function write(name: string, snapshot: Snapshot) {
    stopWriting(name);
    writeOnce(name, snapshot);
    if (isWrittenConstantly(snapshot)) keepWriting(name, snapshot);
  }

  function writeDamaged(name: string) {
    replaceFile(name, '{"version":1,"writtenAt');
  }

  /** Фабрика взяла или отпустила задачу и сразу записала об этом. */
  function changeTasks(name: string, taskIds: string[]) {
    tasks.set(name, taskIds);
    writeOnce(name, { state: "running" });
  }

  function remove(name: string) {
    rmSync(snapshotFile(name), { force: true });
  }

  function stopAll() {
    for (const name of [...rewriting.keys()]) stopWriting(name);
  }

  return { write, writeDamaged, changeTasks, tasksOf, writtenAt, stopWriting, stopAll, remove };
}

export type Snapshots = ReturnType<typeof createSnapshots>;
