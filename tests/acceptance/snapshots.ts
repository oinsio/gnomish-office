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

/** Задача в работе. Без этапа её запись в снимке неполная. */
export type TaskAtStage = { taskId: string; stage?: string; attempt?: number | undefined };

/** Что фабрика пишет в снимок о своих задачах. */
type Slots = {
  tasks: TaskAtStage[];
  /** Без него число мест в снимке не названо. */
  capacity: number | undefined;
  /** Есть ли в снимке раздел о задачах. */
  isWritten: boolean;
};

const describeTask = (task: TaskAtStage) => ({
  attempt: 0,
  ...task,
  since: "2026-01-15T12:00:00Z",
});

function describeSnapshot(
  { state, intervalSeconds = 30, version = 1 }: Snapshot,
  writtenAt: Date,
  { tasks, capacity, isWritten }: Slots,
) {
  return JSON.stringify({
    version,
    writtenAt,
    intervalSeconds,
    lifecycle: { state, reason: null },
    slots: isWritten ? { capacity, entries: tasks.map(describeTask) } : undefined,
  });
}

/** Что фабрики напишут о своих задачах. Пока сценарий не сказал другого, задач нет, а место одно. */
function createSlots() {
  const slots = new Map<string, Slots>();

  function slotsOf(name: string): Slots {
    const known = slots.get(name) ?? { tasks: [], capacity: 1, isWritten: true };
    slots.set(name, known);
    return known;
  }

  return {
    slotsOf,
    tasksOf: (name: string) => slotsOf(name).tasks.map(({ taskId }) => taskId),
  };
}

/** Фабрика заменяет снимок целиком, поэтому половину файла никто не увидит. */
function replaceFile(file: string, content: string) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, content);
  renameSync(`${file}.tmp`, file);
}

/** Снимки, которые фабрики записывают о себе. */
export function createSnapshots(computer: HumanComputer) {
  const rewriting = new Map<string, NodeJS.Timeout>();
  const lastWritten = new Map<string, Date>();
  /** Последний снимок каждой фабрики, чтобы записать его снова с другими задачами. */
  const described = new Map<string, Snapshot>();
  const { slotsOf, tasksOf } = createSlots();
  const writtenAt = (name: string) => lastWritten.get(name);

  const snapshotFile = (name: string) =>
    computer.real(`${annaHome}/projects/${name}/serve/default/snapshot.json`);

  function writeOnce(name: string, snapshot: Snapshot) {
    const time = new Date(Date.now() - (snapshot.ageSeconds ?? 0) * 1000);
    lastWritten.set(name, time);
    described.set(name, snapshot);
    replaceFile(snapshotFile(name), describeSnapshot(snapshot, time, slotsOf(name)));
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
    replaceFile(snapshotFile(name), '{"version":1,"writtenAt');
  }

  /** Фабрика взяла или отпустила задачу и сразу записала об этом. */
  function changeTasks(name: string, taskIds: string[]) {
    slotsOf(name).tasks = taskIds.map((taskId) => ({ taskId, stage: "implement" }));
    writeOnce(name, { state: "running" });
  }

  /** Меняет в снимке сведения о задачах. Состояние и возраст снимка остаются прежними. */
  function changeSlots(name: string, change: (slots: Slots) => void) {
    change(slotsOf(name));
    writeOnce(name, described.get(name) ?? { state: "running" });
  }

  function remove(name: string) {
    rmSync(snapshotFile(name), { force: true });
  }

  function stopAll() {
    for (const name of [...rewriting.keys()]) stopWriting(name);
  }

  return {
    write,
    writeDamaged,
    changeTasks,
    changeSlots,
    tasksOf,
    writtenAt,
    stopWriting,
    stopAll,
    remove,
  };
}

export type Snapshots = ReturnType<typeof createSnapshots>;
