import type { TaskLaw } from "../../src/observation/task-law-contract.ts";
import { writtenAttempt } from "../fixtures/written-documents.ts";
import type { HumanComputer } from "./human-computer.ts";
import { createBranchPast, type LawCommitName, minuteMs, moment } from "./law-branch-past.ts";
import { createLawCommits, type ProjectPipelines } from "./project-pipelines.ts";
import type { Snapshots } from "./snapshots.ts";
import type { TaskBranches } from "./task-branches.ts";
import { numberOfTask } from "./task-number.ts";

const mainBranch = "main";

/** Так фабрика называет записи в ветке задачи. */
const BranchRecord = {
  started: "gnomish: task started",
  resumed: "gnomish: task resumed",
  round: "gnomish: round implement#1",
  escalated: "gnomish: task escalated",
} as const;

type WrittenAttempt = ReturnType<typeof writtenAttempt>;
/** Попытка, о которой говорит сценарий: этап, номер и итог. */
type RecordedRound = { stage: string; round: number; result: string };

/** Задачи сценария, их ветки и то, что документ задачи говорит о базе. */
function createTaskBases(
  computer: HumanComputer,
  snapshots: Snapshots,
  pipelines: ProjectPipelines,
  branches: TaskBranches,
) {
  /** Задачи, базу которых сценарий уже описал в документе. */
  const withBase = new Set<string>();

  /** Ждущая задача: снимок её не называет, но сценарий уже описал её ветку в клоне фабрики. */
  function findWaitingTask(taskNumber: string) {
    const described = branches.findDescribed(taskNumber);
    const project = computer.projects().find((one) => pipelines.cloneOf(one) === described?.clone);
    return described && project ? { project, taskId: described.taskId } : undefined;
  }

  /** Фабрика, которая ведёт задачу с этим номером или передала её человеку, и идентификатор задачи. */
  function findTask(taskNumber: string) {
    for (const project of computer.projects()) {
      const taskId = snapshots.tasksOf(project).find((id) => numberOfTask(id) === taskNumber);
      if (taskId) return { project, taskId };
    }
    const waiting = findWaitingTask(taskNumber);
    if (waiting) return waiting;
    throw new Error(`Ни одна фабрика сценария не ведёт задачу ${taskNumber} и не описала её ветку`);
  }

  /** Ветка задачи. Она появляется, если сценарий её ещё не описал. */
  function ensureBranch(taskNumber: string) {
    const { project, taskId } = findTask(taskNumber);
    branches.ensureOwn(pipelines.cloneOf(project), taskId);
    return project;
  }

  /** Называет базу задачи в её документе. */
  function describeBase(taskNumber: string, base: Record<string, unknown>) {
    ensureBranch(taskNumber);
    withBase.add(taskNumber);
    branches.change(taskNumber, ({ task }) => {
      Object.assign(task, base);
    });
  }

  /** Проект, о ветке для новых задач которого говорит сценарий, не называя его. */
  function onlyProject() {
    const [project] = computer.projects();
    if (!project) throw new Error("В сценарии нет ни одной фабрики");
    return project;
  }

  return {
    findTask,
    ensureBranch,
    describeBase,
    hasBase: (n: string) => withBase.has(n),
    onlyProject,
  };
}

/** Записи фабрики в ветке задачи по порядку. У каждой задачи свои часы: время её последней записи. */
function createTaskRecords(branches: TaskBranches) {
  const lastAt = new Map<string, number>();
  const lastSubject = new Map<string, string>();

  /** Заменяет все записи ветки одной записью о взятии. */
  function start(taskNumber: string, atMs: number) {
    lastAt.set(taskNumber, atMs);
    lastSubject.set(taskNumber, BranchRecord.started);
    branches.change(taskNumber, (branch) => {
      branch.records = [{ attempts: [], subject: BranchRecord.started, at: moment(atMs) }];
    });
  }

  function add(taskNumber: string, subject: string, atMs: number, attempts: WrittenAttempt[] = []) {
    lastAt.set(taskNumber, atMs);
    lastSubject.set(taskNumber, subject);
    branches.change(taskNumber, ({ records }) => {
      records.push({ attempts, subject, at: moment(atMs) });
    });
  }

  /** Момент через столько минут после последней записи задачи. */
  const after = (taskNumber: string, minutes: number) =>
    (lastAt.get(taskNumber) ?? 0) + minutes * minuteMs;

  /** Последняя запись ветки говорит о возврате, то есть подход ещё ничего не записал. */
  const isJustResumed = (taskNumber: string) =>
    lastSubject.get(taskNumber) === BranchRecord.resumed;

  /** Гном начал попытку через 5 минут после последней записи, а фабрика записала её ещё через минуту. */
  function addAttempt(taskNumber: string, taskId: string, { stage, round, result }: RecordedRound) {
    const startedAt = moment(after(taskNumber, 5));
    const attempt = writtenAttempt(taskId, stage, round, { result, startedAt });
    add(taskNumber, BranchRecord.round, after(taskNumber, 6), [attempt]);
  }

  /** Фабрика возвращает задачу прямо сейчас, при работающем приложении. */
  const resumeNow = (taskNumber: string) =>
    branches.commitNext(taskNumber, ({ records }) => {
      records.push({ attempts: [], subject: BranchRecord.resumed });
    });

  return { start, add, addAttempt, after, isJustResumed, resumeNow };
}

/** Прошлое веток задач: когда фабрика взяла задачу и когда вернула её в работу. */
export function createLawTimeline(
  computer: HumanComputer,
  snapshots: Snapshots,
  pipelines: ProjectPipelines,
  branches: TaskBranches,
) {
  const past = createBranchPast(pipelines, createLawCommits(computer, pipelines), Date.now());
  const bases = createTaskBases(computer, snapshots, pipelines, branches);
  const records = createTaskRecords(branches);
  const { ensureBranch, describeBase } = bases;
  /** Коммит, на котором сценарий взял задачу. */
  const takenAt = new Map<string, string>();
  const resumedAt = new Map<string, string>();

  // Фабрика скачивает ветку перед взятием задачи, поэтому запись о взятии чуть позже сдвига.
  function take(taskNumber: string, name: LawCommitName) {
    const project = ensureBranch(taskNumber);
    const { commit, atMs } = past.find(project, name);
    takenAt.set(taskNumber, commit);
    describeBase(taskNumber, { baseCommit: commit, baseRef: mainBranch, baseKind: "branch" });
    records.start(taskNumber, atMs + minuteMs);
    past.writeHistory(project);
  }

  /** До первого упоминания о взятии задача считается взятой на прежнем коммите. */
  function ensureTaken(taskNumber: string) {
    ensureBranch(taskNumber);
    if (!bases.hasBase(taskNumber)) take(taskNumber, "previous");
  }

  /**
   * Фабрика вернула задачу в работу, когда ветка стояла на этом коммите: не раньше чем через 20
   * минут после перехода ветки на него и позже прежних записей задачи.
   */
  function resume(taskNumber: string, name: LawCommitName = "current") {
    ensureTaken(taskNumber);
    const project = ensureBranch(taskNumber);
    // Между двумя возвратами фабрика всегда что-то записывает: задача успела остановиться.
    if (records.isJustResumed(taskNumber)) {
      records.add(taskNumber, BranchRecord.escalated, records.after(taskNumber, 10));
    }
    const { commit, atMs } = past.find(project, name);
    resumedAt.set(taskNumber, commit);
    const at = Math.max(atMs + 20 * minuteMs, records.after(taskNumber, 10));
    records.add(taskNumber, BranchRecord.resumed, at);
    past.writeHistory(project);
  }

  /** Первая запись фабрики после возврата: через 10 минут после него. */
  const addRound = (taskNumber: string) =>
    records.add(taskNumber, BranchRecord.round, records.after(taskNumber, 10));

  /** Возврат, до которого история ветки не достаёт: она начинается позже его первой записи. */
  function resumeBeforeHistory(taskNumber: string) {
    if (!bases.hasBase(taskNumber)) take(taskNumber, "current");
    resume(taskNumber);
    addRound(taskNumber);
    past.forgetBefore(ensureBranch(taskNumber), records.after(taskNumber, 0));
  }

  function recordAttempt(taskNumber: string, attempt: RecordedRound) {
    ensureTaken(taskNumber);
    records.addAttempt(taskNumber, bases.findTask(taskNumber).taskId, attempt);
  }

  return {
    /** Прошлое ветки для новых задач. */
    past,
    commitOf: (project: string, name: LawCommitName) => past.find(project, name).commit,
    take,
    resume,
    resumeBeforeHistory,
    addRound,
    recordAttempt,
    resumeNow: records.resumeNow,
    describeBase,
    takenAt: (taskNumber: string) => takenAt.get(taskNumber),
    resumedAt: (taskNumber: string) => resumedAt.get(taskNumber),
    findTask: bases.findTask,
    onlyProject: bases.onlyProject,
  };
}

export type LawTimeline = ReturnType<typeof createLawTimeline>;

/** Причины, по которым коммит закона неизвестен, словами сценариев. */
export const lawTroubleNames: Record<Extract<TaskLaw, { state: "unknown" }>["reason"], string> = {
  documentsUnread: "документы задачи не прочитаны",
  baseNotNamed: "база не названа",
  baseIsTag: "базой служит тег",
  historyTooShort: "история клона короче",
};
