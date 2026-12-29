import type { Temporal } from "../../shared/clock.ts";
import { Knowledge } from "../contract.ts";
import type { BranchRecord } from "../git/branch-history.ts";
import { createGitRepository } from "../git/git-repository.ts";
import { createGitRuns, type StartGit } from "../git/git-run.ts";
import { isTrouble } from "../git/git-trouble.ts";
import type { DocumentsSource, TaskInClone, TaskTip } from "../task-documents/documents-source.ts";
import { taskKey } from "../task-documents/documents-source.ts";
import { type TaskLaw, type TaskLaws, TaskLawTrouble } from "../task-law-contract.ts";
import {
  followsBranch,
  isBrokenDocument,
  nothingMoved,
  readBase,
  readBaseBranch,
} from "./base-branch.ts";
import { BaseKind, decideLawCommit, type TaskBase, type TaskRunStart } from "./law-commit.ts";
import { isResumed } from "./task-runs.ts";

const documentsUnread: TaskLaw = {
  state: Knowledge.unknown,
  reason: TaskLawTrouble.documentsUnread,
};

/** Закон задачи и можно ли больше не узнавать его, пока в ветке задачи нет новой записи. */
export type ReadTaskLaw = { law: TaskLaw; isSettled: boolean };

/** С чего начался нынешний подход, по записям ветки задачи от новой к старой. */
function findRunStart(records: readonly BranchRecord[]): TaskRunStart {
  const resumedPlace = records.findIndex(isResumed);
  if (resumedPlace < 0) return { isResumed: false };
  return { isResumed: true, nextRecordAt: records[resumedPlace - 1]?.at ?? null };
}

/** Коммит закона и когда он сделан. */
export type DatedCommit = TaskLaws[number]["commits"][number];

type TimedCommit = { commit: string; time: Temporal.Instant | null };

/** Коммит без даты считается самым старым. */
const msOf = (time: Temporal.Instant | null) => time?.epochMilliseconds ?? 0;
const isSameMoment = ({ time }: TimedCommit, other: Temporal.Instant | null) =>
  msOf(time) === msOf(other);

const firstRun: TaskRunStart = { isResumed: false };
const settled = (law: TaskLaw): ReadTaskLaw => ({ law, isSettled: true });
/** Git мог отказать случайно, поэтому в следующий раз приложение спросит снова. */
const unread: ReadTaskLaw = { law: documentsUnread, isSettled: false };

/** Узнаёт коммит закона задачи по её ветке и по истории базовой ветки. Клон не меняет. */
export function createTaskLawSource(startGit: StartGit) {
  const runs = createGitRuns(startGit);
  const openRepository = (about: TaskInClone) =>
    createGitRepository(runs, about.clone, taskKey(about));

  /** Закон задачи, у которой могли быть возвраты в работу. О них говорят записи её ветки. */
  async function readByRecords(about: TaskInClone, tip: TaskTip, base: TaskBase) {
    const records = await openRepository(about).findRecords(tip.commit, base.commit);
    if (isTrouble(records)) return unread;
    const run = findRunStart(records);
    const isMoved = run.isResumed && followsBranch(base);
    const branch = isMoved ? await readBaseBranch(openRepository(about), base.ref) : nothingMoved;
    if (isTrouble(branch)) return unread;
    // Пока после возврата нет записи, фабрика могла ещё не скачать базовую ветку.
    const isWaitingForRecord = run.isResumed && run.nextRecordAt === null;
    return { law: decideLawCommit({ base, run, ...branch }), isSettled: !isWaitingForRecord };
  }

  // Requirement: observation/task-law / Чтение коммитов закона не меняет клон
  /** Закон задачи, последний коммит ветки которой уже известен. */
  async function read(about: TaskInClone, tip: TaskTip): Promise<ReadTaskLaw> {
    const base = await readBase(openRepository(about), tip.commit);
    if (base && isTrouble(base)) return isBrokenDocument(base) ? settled(documentsUnread) : unread;
    if (!base || base.kind === BaseKind.commit) {
      return settled(decideLawCommit({ base, run: firstRun, ...nothingMoved }));
    }
    return readByRecords(about, tip, base);
  }

  /** Эти коммиты с датами, от нового к старому. Дата `null`, если коммита нет в клоне. */
  async function orderCommits(clone: string, commits: readonly string[]): Promise<DatedCommit[]> {
    const repository = createGitRepository(runs, clone);
    const timed = await Promise.all(
      commits.map(async (commit) => {
        const time = await repository.readTime(commit);
        return { commit, time: isTrouble(time) ? null : time };
      }),
    );
    /** Сколько коммитов с той же датой старше этого. По дате их не различить, поэтому отвечает Git. */
    async function countOlderTwins({ commit, time }: TimedCommit) {
      const twins = timed.filter((other) => other.commit !== commit && isSameMoment(other, time));
      const ahead = await Promise.all(twins.map((twin) => repository.isAhead(commit, twin.commit)));
      return ahead.filter(Boolean).length;
    }
    const ranked = await Promise.all(
      timed.map(async (one) => ({ ...one, olderTwins: await countOlderTwins(one) })),
    );
    return ranked
      .toSorted(
        (one, other) => msOf(other.time) - msOf(one.time) || other.olderTwins - one.olderTwins,
      )
      .map(({ commit, time }) => ({ commit, committedAt: time?.toString() ?? null }));
  }

  return { read, orderCommits, whenStopped: runs.whenStopped, stopAll: runs.stopAll };
}
/** Чтение законов задач вместе с поиском последнего коммита ветки задачи. */
export type TaskLawSource = ReturnType<typeof createTaskLawSource> &
  Pick<DocumentsSource, "findTip">;
