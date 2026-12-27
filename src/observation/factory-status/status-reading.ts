import type { Clock } from "../../shared/clock.ts";
import type { Factory, StatusReport } from "../contract.ts";
import { snapshotFile } from "../folder-reading/factory-home-layout.ts";
import { rememberReading } from "../folder-reading/limited-reading.ts";
import {
  nothingRecorded,
  type RecordedWork,
  reportStatus,
  unreadableSnapshot,
} from "./observed-factory.ts";
import { readSnapshotFile } from "./snapshot-file.ts";
import { translateSnapshot } from "./snapshot-format.ts";

export type StatusReading = RecordedWork & {
  report: StatusReport;
  /** Когда фабрика записала снимок. `null`, если его не прочитать. */
  writtenAt: string | null;
};

/** Читает снимок фабрики. Состояние зависит и от времени, поэтому каждый раз определяется заново. */
export function createStatusReading(clock: Clock) {
  const readSnapshot = rememberReading(readSnapshotFile, unreadableSnapshot);
  return async (factory: Factory): Promise<StatusReading> => {
    const read = await readSnapshot(snapshotFile(factory));
    const snapshot = typeof read === "string" ? translateSnapshot(read) : read;
    const known = "reason" in snapshot ? undefined : snapshot;
    const { tasksInProgress, slotCount } = known ?? nothingRecorded;
    return {
      report: reportStatus(snapshot, clock.now()),
      tasksInProgress,
      slotCount,
      writtenAt: known?.writtenAt.toString() ?? null,
    };
  };
}
