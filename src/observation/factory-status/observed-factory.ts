import type { Temporal } from "../../shared/clock.ts";
import type { TaskInProgress } from "../../workshop/task-in-progress.ts";
import {
  FactoryStatus,
  SnapshotGap,
  type StatusReport,
  type UnknownStatus,
  unknown,
} from "../contract.ts";

/** Сколько промежутков между записями снимок считается свежим. */
const freshIntervals = 3;

/** Состояние, которое фабрика сама записала в снимок. */
export type RecordedStatus = Exclude<FactoryStatus, typeof FactoryStatus.unresponsive>;

/** Что фабрика записала о своих задачах. */
export type RecordedWork = {
  /** Задачи, которые фабрика ведёт. `null`, если снимок назвал их неполно или никак. */
  tasksInProgress: readonly TaskInProgress[] | null;
  /** Сколько задач фабрика может вести сразу. `null`, если снимок этого не назвал. */
  slotCount: number | null;
};

/** Последняя запись фабрики о себе. */
export type Snapshot = {
  recorded: RecordedStatus;
  writtenAt: Temporal.Instant;
  intervalSeconds: number;
} & RecordedWork;

export const noSnapshot: UnknownStatus = { status: unknown, reason: SnapshotGap.noSnapshot };
export const nothingRecorded: RecordedWork = { tasksInProgress: null, slotCount: null };
export const unreadableSnapshot: UnknownStatus = {
  status: unknown,
  reason: SnapshotGap.unreadable,
};

function isStale({ writtenAt, intervalSeconds }: Snapshot, now: Temporal.Instant): boolean {
  const ageSeconds = now.since(writtenAt).total("seconds");
  return ageSeconds > intervalSeconds * freshIntervals;
}

// Requirement: observation/factory-status / Фабрика не отвечает
// Requirement: observation/factory-status / Остановленная фабрика остаётся остановленной
/** Состояние фабрики. Оно следует только из последнего снимка и текущего времени. */
export function reportStatus(
  snapshot: Snapshot | UnknownStatus,
  now: Temporal.Instant,
): StatusReport {
  if ("reason" in snapshot) return snapshot;
  const { recorded } = snapshot;
  const writtenAt = snapshot.writtenAt.toString();
  if (recorded === FactoryStatus.stopped) return { status: recorded, writtenAt };
  if (isStale(snapshot, now)) return { status: FactoryStatus.unresponsive, writtenAt };
  return { status: recorded };
}
