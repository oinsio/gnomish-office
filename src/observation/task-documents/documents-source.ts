import type { Temporal } from "../../shared/clock.ts";
import { collectAttempts } from "../../workshop/task-journey.ts";
import type { TaskRecord } from "../../workshop/task-record.ts";
import { Knowledge } from "../contract.ts";
import {
  BranchOrigin,
  DocumentsTrouble,
  type DocumentTrouble,
  type ReadDocuments,
  type ReadRuns,
} from "../documents-contract.ts";
import { fileIn } from "../git/git-objects.ts";
import { createGitRepository } from "../git/git-repository.ts";
import { createGitRuns, type StartGit } from "../git/git-run.ts";
import { isTrouble } from "../git/git-trouble.ts";
import { createRepositoryCheck, type HasRepository } from "../git/repository-check.ts";
import { stateDocument, translateState } from "./state-format.ts";
import { nameTaskBranch } from "./task-branch.ts";
import { taskDocument, translateTask } from "./task-format.ts";

type GitAccess = {
  startGit: StartGit;
  hasRepository: HasRepository;
  /** Узнаёт подходы задачи по её ветке и по истории базовой ветки. */
  readRuns: (about: TaskInClone, tip: TaskTip) => Promise<ReadRuns>;
};

/** Задача и клон, в котором лежит её ветка. */
export type TaskInClone = { clone: string; taskId: string };

/** Ветка, из которой читаются документы, и её последний коммит. */
export type TaskTip = { origin: BranchOrigin; commit: string; committedAt: Temporal.Instant };

const documentsFolder = ".gnomish-task/";
const taskPath = `${documentsFolder}${taskDocument}`;
const statePath = `${documentsFolder}${stateDocument}`;

const branchFolders = {
  [BranchOrigin.own]: "refs/heads/",
  [BranchOrigin.serverCopy]: "refs/remotes/origin/",
};

/** Так приложение различает задачи в разных клонах. */
export const taskKey = ({ clone, taskId }: TaskInClone) => JSON.stringify([clone, taskId]);

function describeTask(record: TaskRecord | DocumentTrouble): ReadDocuments["task"] {
  return isTrouble(record)
    ? { state: Knowledge.unknown, trouble: record }
    : { state: Knowledge.known, record };
}

/** Записи после последней, которой в ветке нет. Раньше неё лежат записи уже доставленных задач. */
const recordsOfThisTask = (states: readonly (string | undefined)[]) =>
  states.slice(states.lastIndexOf(undefined) + 1);

// Requirement: observation/task-documents / Прежние записи состояния
/** Попытки из всех записей состояния. Без последней записи неизвестны и они. */
function describeAttempts(states: readonly (string | undefined)[]): ReadDocuments["attempts"] {
  const last = translateState(states.at(-1));
  if (isTrouble(last)) return { state: Knowledge.unknown, trouble: last };
  const records = recordsOfThisTask(states).map(translateState);
  const readable = records.flatMap((record) => (isTrouble(record) ? [] : [record]));
  return {
    state: Knowledge.known,
    list: collectAttempts(readable),
    isPartial: readable.length < records.length,
  };
}

/** Читает документы задач из Git клона. Рабочую папку клона не трогает. */
export function createDocumentsSource({ startGit, hasRepository, readRuns }: GitAccess) {
  const runs = createGitRuns(startGit);
  const findRepositoryTrouble = createRepositoryCheck(hasRepository);
  const openRepository = (about: TaskInClone) =>
    createGitRepository(runs, about.clone, taskKey(about));

  // Requirement: observation/task-documents / Своя ветка и копия с сервера
  /** Последний коммит ветки задачи. Своя ветка важнее копии с сервера. */
  async function findTip(about: TaskInClone): Promise<TaskTip | DocumentsTrouble> {
    const branch = nameTaskBranch(about.taskId);
    if (!branch) return { reason: DocumentsTrouble.branchMissing };
    const trouble = await findRepositoryTrouble(about.clone);
    if (trouble) return trouble;
    const refOf = (origin: BranchOrigin) => `${branchFolders[origin]}${branch}`;
    const origins = [BranchOrigin.own, BranchOrigin.serverCopy];
    const tips = await openRepository(about).findTips(origins.map(refOf));
    if (isTrouble(tips)) return tips;
    const origin = origins.find((candidate) => tips.has(refOf(candidate)));
    const tip = origin && tips.get(refOf(origin));
    return tip ? { origin, ...tip } : { reason: DocumentsTrouble.branchMissing };
  }

  // Requirement: observation/task-documents / Документы прочитать не удалось
  /** Документы из этого коммита и прежние записи состояния из его истории. */
  async function read(about: TaskInClone, tip: TaskTip): Promise<ReadDocuments | DocumentsTrouble> {
    const { origin, commit, committedAt } = tip;
    const repository = openRepository(about);
    const changes = await repository.findChanges(commit, statePath);
    if (isTrouble(changes)) return changes;
    const taskFile = fileIn(commit, taskPath);
    const stateFiles = changes.map((change) => fileIn(change, statePath));
    const texts = await repository.readAll([taskFile, ...stateFiles]);
    if (isTrouble(texts)) return texts;
    const states = stateFiles.map((file) => texts.get(file));
    if (!texts.has(taskFile) && states.at(-1) === undefined) {
      return { reason: DocumentsTrouble.noDocuments };
    }
    const record = translateTask(texts.get(taskFile));
    // Разные идентификаторы могут дать одно название ветки.
    if (!isTrouble(record) && record.taskId !== about.taskId) {
      return { reason: DocumentsTrouble.noDocuments };
    }
    return {
      origin,
      committedAt: committedAt.toString(),
      task: describeTask(record),
      attempts: describeAttempts(states),
      runs: await readRuns(about, tip),
    };
  }

  return { findTip, read, whenStopped: runs.whenStopped, stopAll: runs.stopAll };
}
export type DocumentsSource = ReturnType<typeof createDocumentsSource>;
