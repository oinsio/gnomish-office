import type { Temporal } from "../../shared/clock.ts";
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

/** Последняя запись фабрики о себе. */
export type Snapshot = {
  recorded: RecordedStatus;
  writtenAt: Temporal.Instant;
  intervalSeconds: number;
  /** Задачи, которые фабрика ведёт. `undefined`, если снимок их не назвал. */
  taskIds: readonly string[] | undefined;
};

export const noSnapshot: UnknownStatus = { status: unknown, reason: SnapshotGap.noSnapshot };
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
