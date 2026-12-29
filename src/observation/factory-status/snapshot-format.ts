import { z } from "zod";
import { Temporal } from "../../shared/clock.ts";
import type { TaskInProgress } from "../../workshop/task-in-progress.ts";
import { FactoryStatus, SnapshotGap, type UnknownStatus, unknown } from "../contract.ts";
import { taskNumberIn } from "../factory-words/factory-words.ts";
import { parseJson } from "../folder-reading/json-text.ts";
import {
  nothingRecorded,
  type RecordedStatus,
  type RecordedWork,
  type Snapshot,
  unreadableSnapshot,
} from "./observed-factory.ts";

const knownVersion = 1;

const versionSchema = z.object({ version: z.number().optional() });

const snapshotSchema = z.object({
  writtenAt: z.iso.datetime().transform((text) => Temporal.Instant.from(text)),
  intervalSeconds: z.int().positive(),
  lifecycle: z.object({ state: z.string() }),
});

const slotsSchema = z.object({
  slots: z.object({ capacity: z.unknown().optional(), entries: z.unknown().optional() }),
});
const slotCountSchema = z.int().nonnegative();
const entriesSchema = z.array(
  z.object({
    taskId: z.string().min(1),
    stage: z.string().min(1),
    attempt: z.int().nonnegative().catch(0),
  }),
);

/** Слова фабрики о своём состоянии. */
const statusByWord = new Map<string, RecordedStatus>([
  ["running", FactoryStatus.running],
  ["draining", FactoryStatus.draining],
  ["stopping", FactoryStatus.stopping],
  ["stopped", FactoryStatus.stopped],
]);

/** Если фабрика назвала задачу дважды, верна последняя запись. */
function readTasks(entries: unknown): TaskInProgress[] | null {
  const written = entriesSchema.safeParse(entries).data;
  if (!written) return null;
  const tasks = written.map(({ taskId, ...work }) => ({
    taskId,
    taskNumber: taskNumberIn(taskId),
    ...work,
  }));
  return [...new Map(tasks.map((task) => [task.taskNumber, task])).values()];
}

// Requirement: observation/tasks-in-progress / Задачи в работе по снимку
// Requirement: observation/tasks-in-progress / Число мест для задач
// Requirement: observation/tasks-in-progress / Задачи в работе неизвестны
/** Без сведений о задачах состояние всё равно известно, поэтому их отсутствие снимок не портит. */
function readWork(content: unknown): RecordedWork {
  const slots = slotsSchema.safeParse(content).data?.slots;
  if (!slots) return nothingRecorded;
  return {
    tasksInProgress: readTasks(slots.entries),
    slotCount: slotCountSchema.safeParse(slots.capacity).data ?? null,
  };
}

// Requirement: observation/factory-status / Состояние по снимку
// Requirement: observation/factory-status / Состояние неизвестно
/** Переводит снимок Gnomish Factory версии 1. Если перевести нельзя, называет причину. */
export function translateSnapshot(text: string): Snapshot | UnknownStatus {
  const content = parseJson(text);
  const format = versionSchema.safeParse(content).data;
  if (!format) return unreadableSnapshot;
  if (format.version !== knownVersion) {
    const version = format.version === undefined ? null : String(format.version);
    return { status: unknown, reason: SnapshotGap.unfamiliarFormat, version };
  }

  const { data: snapshot } = snapshotSchema.safeParse(content);
  if (!snapshot) return unreadableSnapshot;
  const { writtenAt, intervalSeconds, lifecycle } = snapshot;
  const recorded = statusByWord.get(lifecycle.state);
  if (!recorded) {
    return { status: unknown, reason: SnapshotGap.unfamiliarStatus, word: lifecycle.state };
  }
  return { recorded, writtenAt, intervalSeconds, ...readWork(content) };
}
