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

export const isResumed = ({ subject }: BranchRecord) => subject === RunRecord.resumed;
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
      // Фабрика скачивает базовую ветку после записи о возврате и до следующей записи.
      const run: TaskRunStart = isResumed(record)
        ? { isResumed: true, nextRecordAt: records[place - 1]?.at ?? null }
        : { isResumed: false };
      return [{ startedAt: record.at, law: decideLawCommit({ base, run, ...branch }) }];
    })
    .reverse();
}
