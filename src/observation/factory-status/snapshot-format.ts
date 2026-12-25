import { z } from "zod";
import { Temporal } from "../../shared/clock.ts";
import { FactoryStatus, SnapshotGap, type UnknownStatus, unknown } from "../contract.ts";
import { parseJson } from "../folder-reading/json-text.ts";
import { type RecordedStatus, type Snapshot, unreadableSnapshot } from "./observed-factory.ts";

const knownVersion = 1;

const versionSchema = z.object({ version: z.number().optional() });

const snapshotSchema = z.object({
  writtenAt: z.iso.datetime().transform((text) => Temporal.Instant.from(text)),
  intervalSeconds: z.int().positive(),
  lifecycle: z.object({ state: z.string() }),
});

const slotsSchema = z.object({
  slots: z.object({ entries: z.array(z.object({ taskId: z.string() })) }),
});

/** Слова фабрики о своём состоянии. */
const statusByWord = new Map<string, RecordedStatus>([
  ["running", FactoryStatus.running],
  ["draining", FactoryStatus.draining],
  ["stopping", FactoryStatus.stopping],
  ["stopped", FactoryStatus.stopped],
]);

/** Без списка задач состояние всё равно известно, поэтому его отсутствие снимок не портит. */
const readTaskIds = (content: unknown) =>
  slotsSchema.safeParse(content).data?.slots.entries.map(({ taskId }) => taskId);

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
  return { recorded, writtenAt, intervalSeconds, taskIds: readTaskIds(content) };
}
