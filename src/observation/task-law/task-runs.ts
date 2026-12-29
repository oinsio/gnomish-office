import type { Temporal } from "../../shared/clock.ts";
import type { BranchRecord } from "../git/branch-history.ts";
import type { TaskLaw } from "../task-law-contract.ts";
import { type BaseMove, decideLawCommit, type TaskBase, type TaskRunStart } from "./law-commit.ts";

/** Так фабрика называет коммиты в ветке задачи, когда берёт её и когда возвращает в работу. */
const RunRecord = {
  started: "gnomish: task started",
  resumed: "gnomish: task resumed",
} as const;

/** Подход задачи: когда он начался и какой у него коммит закона. */
export type ReadRun = { startedAt: Temporal.Instant; law: TaskLaw };

type BaseBranch = {
  /** История базовой ветки от новой записи к старой. */
  history: readonly BaseMove[];
  /** Коммит, на котором базовая ветка стоит сейчас. */
  current: string | undefined;
};

/** Подход, который начался со взятия задачи, а не с возврата. */
export const firstRun: TaskRunStart = { isResumed: false };

export const isResumed = ({ subject }: BranchRecord) => subject === RunRecord.resumed;

/**
 * Подход после возврата, запись о котором стоит на этом месте. Записи идут от новой к старой.
 * Фабрика скачивает базовую ветку после записи о возврате и до следующей записи.
 */
export const describeResumedRun = (
  records: readonly BranchRecord[],
  place: number,
): TaskRunStart => ({ isResumed: true, nextRecordAt: records[place - 1]?.at ?? null });

const beginsRun = (record: BranchRecord) =>
  record.subject === RunRecord.started || isResumed(record);

// Requirement: observation/task-law / Коммиты закона всех подходов задачи
/** Подходы задачи по записям её ветки, от первого к последнему. Записи идут от новой к старой. */
export function listRuns(
  records: readonly BranchRecord[],
  base: TaskBase,
  branch: BaseBranch,
): ReadRun[] {
  return records
    .flatMap((record, place): ReadRun[] => {
      if (!beginsRun(record)) return [];
      const run = isResumed(record) ? describeResumedRun(records, place) : firstRun;
      return [{ startedAt: record.at, law: decideLawCommit({ base, run, ...branch }) }];
    })
    .reverse();
}
