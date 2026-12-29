import type { Temporal } from "../../shared/clock.ts";
import type { ValueOf } from "../../shared/named-values.ts";
import { Knowledge } from "../contract.ts";
import { type TaskLaw, TaskLawTrouble } from "../task-law-contract.ts";

/** Чем служит база задачи. Слова те же, какими их пишет фабрика в документе задачи. */
export const BaseKind = { branch: "branch", tag: "tag", commit: "commit" } as const;
export type BaseKind = ValueOf<typeof BaseKind>;

/** Базовая ветка задачи. У документа старого вида названия и вида нет. */
export type TaskBase = { ref: string | null; kind: BaseKind | null; commit: string };

/**
 * С чего начался нынешний подход задачи. После возврата известен момент первой записи в ветке
 * задачи, а пока фабрика её не сделала, он `null`.
 */
export type TaskRunStart =
  { isResumed: false } | { isResumed: true; nextRecordAt: Temporal.Instant | null };

/** Запись истории базовой ветки: в этот момент копия ветки с сервера перешла на этот коммит. */
export type BaseMove = { at: Temporal.Instant; commit: string };

type Circumstances = {
  /** Базы нет, если документ задачи её не называет. */
  base: TaskBase | undefined;
  run: TaskRunStart;
  /** История базовой ветки от новой записи к старой. */
  history: readonly BaseMove[];
  /** Коммит, на котором базовая ветка стоит сейчас. Его нет, если ветки нет в клоне. */
  current: string | undefined;
};

const known = (commit: string): TaskLaw => ({ state: Knowledge.known, commit });
const unknown = (reason: TaskLawTrouble): TaskLaw => ({ state: Knowledge.unknown, reason });

/** Коммит, на котором ветка стояла перед этим моментом. Сдвиг в ту же секунду ещё не считается. */
const findCommitBefore = (moment: Temporal.Instant, history: readonly BaseMove[]) =>
  history.find(({ at }) => at.epochMilliseconds < moment.epochMilliseconds)?.commit;

/** Коммит, из которого фабрика прочитала закон после возврата задачи с базой-веткой. */
function findResumedCommit(
  nextRecordAt: Temporal.Instant | null,
  { history, current }: Pick<Circumstances, "history" | "current">,
): TaskLaw {
  const commit = nextRecordAt ? findCommitBefore(nextRecordAt, history) : current;
  return commit ? known(commit) : unknown(TaskLawTrouble.historyTooShort);
}

// Requirement: observation/task-law / Коммит закона задачи без возврата
// Requirement: observation/task-law / Коммит закона после возврата в работу
// Requirement: observation/task-law / Коммит закона задачи неизвестен
/** Коммит закона нынешнего подхода задачи. Фабрика его не записывает, поэтому это вывод. */
export function decideLawCommit({ base, run, ...branch }: Circumstances): TaskLaw {
  if (!base) return unknown(TaskLawTrouble.baseNotNamed);
  if (!run.isResumed) return known(base.commit);
  switch (base.kind) {
    case BaseKind.commit:
      return known(base.commit);
    case BaseKind.tag:
      return unknown(TaskLawTrouble.baseIsTag);
    case null:
      return unknown(TaskLawTrouble.baseNotNamed);
    case BaseKind.branch:
      return findResumedCommit(run.nextRecordAt, branch);
  }
}
