import { Knowledge } from "../contract.ts";
import type { ReadRuns } from "../documents-contract.ts";
import { createGitRepository, type GitRepository } from "../git/git-repository.ts";
import { createGitRuns, type StartGit } from "../git/git-run.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { type TaskInClone, type TaskTip, taskKey } from "../task-documents/documents-source.ts";
import type { TaskLaw } from "../task-law-contract.ts";
import {
  followsBranch,
  isBrokenDocument,
  nothingMoved,
  readBase,
  readBaseBranch,
} from "./base-branch.ts";
import { isResumed, listRuns } from "./task-runs.ts";

const noRuns: ReadRuns = { state: Knowledge.known, list: [] };
/** Git мог отказать случайно, поэтому это не то же, что «подходов нет». */
const runsUnread: ReadRuns = { state: Knowledge.unknown };

/** Когда сделан коммит закона. `null`, если закон неизвестен или коммита нет в клоне. */
async function dateLaw(repository: GitRepository, law: TaskLaw) {
  if (law.state !== Knowledge.known) return null;
  const time = await repository.readTime(law.commit);
  return isTrouble(time) ? null : time.toString();
}

/** Подходы задачи с базой, которую назвал её документ. */
async function readRunsFrom(repository: GitRepository, tipCommit: string): Promise<ReadRuns> {
  const base = await readBase(repository, tipCommit);
  if (base && isTrouble(base)) return isBrokenDocument(base) ? noRuns : runsUnread;
  if (!base) return noRuns;
  const records = await repository.findRecords(tipCommit, base.commit);
  if (isTrouble(records)) return runsUnread;
  // Историю базовой ветки приложение читает один раз на все подходы.
  const isMoved = records.some(isResumed) && followsBranch(base);
  const branch = isMoved ? await readBaseBranch(repository, base.ref) : nothingMoved;
  if (isTrouble(branch)) return runsUnread;
  const list = listRuns(records, base, branch).map(async ({ startedAt, law }) => ({
    startedAt: startedAt.toString(),
    law,
    committedAt: await dateLaw(repository, law),
  }));
  return { state: Knowledge.known, list: await Promise.all(list) };
}

// Requirement: observation/task-law / Коммиты закона всех подходов задачи
/** Узнаёт подходы задачи по записям её ветки и по истории базовой ветки. Клон не меняет. */
export function createTaskRunsSource(startGit: StartGit) {
  const runs = createGitRuns(startGit);
  const readRuns = (about: TaskInClone, tip: Pick<TaskTip, "commit">) =>
    readRunsFrom(createGitRepository(runs, about.clone, taskKey(about)), tip.commit);
  return { readRuns, stopAll: runs.stopAll };
}
