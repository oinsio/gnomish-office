import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { annaHome, type HumanComputer } from "./human-computer.ts";

/** Как часто работающая фабрика обновляет снимок, пока сценарий не скажет, что она замолчала. */
const rewritePeriodMs = 300;

type Snapshot = {
  state: string;
  ageSeconds?: number;
  intervalSeconds?: number;
  version?: number;
};

/** Снимки, которые фабрики записывают о себе. */
export function createSnapshots(computer: HumanComputer) {
  const rewriting = new Map<string, NodeJS.Timeout>();
  const lastWritten = new Map<string, Date>();
  const tasks = new Map<string, string[]>();

  const snapshotFile = (name: string) =>
    computer.real(`${annaHome}/projects/${name}/serve/default/snapshot.json`);

  function stopRewriting(name: string) {
    clearInterval(rewriting.get(name));
    rewriting.delete(name);
  }

  /** Фабрика заменяет снимок целиком, поэтому половину файла никто не увидит. */
  function replaceSnapshot(name: string, content: string) {
    const file = snapshotFile(name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.tmp`, content);
    renameSync(`${file}.tmp`, file);
  }

  function writeSnapshot(name: string, snapshot: Snapshot) {
    const { state, ageSeconds = 0, intervalSeconds = 30, version = 1 } = snapshot;
    const entries = (tasks.get(name) ?? []).map((taskId) => ({
      taskId,
      stage: "implement",
      attempt: 1,
      since: "2026-01-15T12:00:00Z",
    }));
    const writtenAt = new Date(Date.now() - ageSeconds * 1000);
    lastWritten.set(name, writtenAt);
    const lifecycle = { state, reason: null };
    const slots = { capacity: 1, entries };
    replaceSnapshot(
      name,
      JSON.stringify({ version, writtenAt, intervalSeconds, lifecycle, slots }),
    );
  }

  return {
    write(name: string, snapshot: Snapshot) {
      stopRewriting(name);
      writeSnapshot(name, snapshot);
      // «Записан 0 секунд назад» означает, что фабрика работает прямо сейчас и пишет дальше.
      if (snapshot.ageSeconds !== 0) return;
      rewriting.set(
        name,
        setInterval(() => writeSnapshot(name, snapshot), rewritePeriodMs),
      );
    },
    writtenAt: (name: string) => lastWritten.get(name),
    stopWriting: stopRewriting,
    writeDamaged: (name: string) => replaceSnapshot(name, '{"version":1,"writtenAt'),
    remove: (name: string) => rmSync(snapshotFile(name), { force: true }),
    tasksOf: (name: string) => tasks.get(name) ?? [],
    /** Фабрика взяла или отпустила задачу и сразу записала об этом. */
    changeTasks(name: string, taskIds: string[]) {
      tasks.set(name, taskIds);
      writeSnapshot(name, { state: "running" });
    },
    stopAll() {
      for (const name of [...rewriting.keys()]) stopRewriting(name);
    },
  };
}

export type Snapshots = ReturnType<typeof createSnapshots>;
