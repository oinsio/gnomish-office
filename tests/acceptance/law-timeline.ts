import type { TaskLaw } from "../../src/observation/task-law-contract.ts";
import type { HumanComputer } from "./human-computer.ts";
import {
  createLawCommits,
  type LawCommits,
  type PipelineBranch,
  type ProjectPipelines,
} from "./project-pipelines.ts";
import type { Snapshots } from "./snapshots.ts";
import type { TaskBranches } from "./task-branches.ts";
import { numberOfTask } from "./task-number.ts";

const hourMs = 3_600_000;
const minuteMs = 60_000;
const mainBranch = "main";

/** Так фабрика называет записи в ветке задачи. */
const BranchRecord = {
  started: "gnomish: task started",
  resumed: "gnomish: task resumed",
  round: "gnomish: round implement#1",
} as const;

/** Коммит ветки для новых задач, о котором говорит сценарий. */
export type LawCommitName = "oldest" | "previous" | "current";

/** Коммит закона и момент, когда копия ветки с сервера на него перешла. */
type Move = { commit: string; atMs: number };

/** Что сценарий сказал о коммитах ветки для новых задач одного проекта. */
type ProjectPast = {
  oldest?: Move;
  previous?: Move;
  /** Коммиты, с которых ветка уже ушла, потому что сценарий сказал о новом коммите. */
  left: Move[];
  /** Когда ветка перешла на нынешний коммит. */
  currentAtMs: number;
};

const moment = (ms: number) => new Date(ms).toISOString();

/**
 * Прошлое ветки для новых задач, каким его описал сценарий. Самый старый коммит появился трое
 * суток назад, прежний двое, нынешний сутки назад.
 */
function createBranchPast(pipelines: ProjectPipelines, commits: LawCommits, startMs: number) {
  const pasts = new Map<string, ProjectPast>();

  function pastOf(project: string): ProjectPast {
    const known = pasts.get(project);
    if (known) return known;
    const fresh = { left: [], currentAtMs: startMs - 24 * hourMs };
    pasts.set(project, fresh);
    return fresh;
  }

  const current = (project: string): Move => ({
    commit: commits.currentCommit(project),
    atMs: pastOf(project).currentAtMs,
  });

  /** Записывает историю ветки для новых задач так, как её описал сценарий. */
  function writeHistory(project: string) {
    const { oldest, previous, left } = pastOf(project);
    const moves = [oldest, previous, ...left, current(project)].flatMap((move) => move ?? []);
    commits.writeHistory(
      project,
      moves.map(({ commit, atMs }) => ({ commit, at: moment(atMs) })),
    );
  }

  /** Коммит, которого в основной ветке уже нет. Без правки в нём то же, что в основной ветке. */
  function describeEarlier(
    project: string,
    name: "oldest" | "previous",
    change: (branch: PipelineBranch) => void = () => {},
  ) {
    const daysAgo = name === "oldest" ? 3 : 2;
    const commit = commits.commitAside(project, name, change);
    pastOf(project)[name] = { commit, atMs: startMs - daysAgo * 24 * hourMs };
    writeHistory(project);
  }

  function find(project: string, name: LawCommitName): Move {
    if (name === "current") return current(project);
    if (!pastOf(project)[name]) describeEarlier(project, name);
    const move = pastOf(project)[name];
    if (!move) throw new Error(`Сценарий не описал коммит ${name} проекта ${project}`);
    return move;
  }

  /** В ветку для новых задач приходит новый коммит: через час после прежнего. */
  function moveOn(project: string) {
    const past = pastOf(project);
    past.left.push(current(project));
    past.currentAtMs += hourMs;
    pipelines.change(project, () => {});
    writeHistory(project);
  }

  return { describeEarlier, find, moveOn, writeHistory };
}

/** Задачи сценария, их ветки и то, что документ задачи говорит о базе. */
function createTaskBases(
  computer: HumanComputer,
  snapshots: Snapshots,
  pipelines: ProjectPipelines,
  branches: TaskBranches,
) {
  /** Задачи, базу которых сценарий уже описал в документе. */
  const withBase = new Set<string>();

  /** Фабрика, которая ведёт задачу с этим номером, и идентификатор задачи. */
  function findTask(taskNumber: string) {
    for (const project of computer.projects()) {
      const taskId = snapshots.tasksOf(project).find((id) => numberOfTask(id) === taskNumber);
      if (taskId) return { project, taskId };
    }
    throw new Error(`Ни одна фабрика сценария не ведёт задачу ${taskNumber}`);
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

/** Фабрика возвращает задачу прямо сейчас, при работающем приложении. */
const resumeNow = (branches: TaskBranches, taskNumber: string) =>
  branches.commitNext(taskNumber, ({ records }) => {
    records.push({ attempts: [], subject: BranchRecord.resumed });
  });

/** Прошлое веток задач: когда фабрика взяла задачу и когда вернула её в работу. */
export function createLawTimeline(
  computer: HumanComputer,
  snapshots: Snapshots,
  pipelines: ProjectPipelines,
  branches: TaskBranches,
) {
  const startMs = Date.now();
  const past = createBranchPast(pipelines, createLawCommits(computer, pipelines), startMs);
  const bases = createTaskBases(computer, snapshots, pipelines, branches);
  const { ensureBranch, describeBase } = bases;
  /** Коммит, на котором сценарий взял задачу. */
  const takenAt = new Map<string, string>();
  const resumedAt = new Map<string, Move>();

  // Фабрика скачивает ветку перед взятием задачи, поэтому запись о взятии чуть позже сдвига.
  function take(taskNumber: string, name: LawCommitName) {
    const project = ensureBranch(taskNumber);
    const { commit, atMs } = past.find(project, name);
    takenAt.set(taskNumber, commit);
    describeBase(taskNumber, { baseCommit: commit, baseRef: mainBranch, baseKind: "branch" });
    const at = moment(atMs + minuteMs);
    branches.change(taskNumber, (branch) => {
      branch.records = [{ attempts: [], subject: BranchRecord.started, at }];
    });
    past.writeHistory(project);
  }

  /** Фабрика вернула задачу в работу в этот момент. До возврата задача шла по прежнему коммиту. */
  function resumeAt(taskNumber: string, atMs: number) {
    const project = ensureBranch(taskNumber);
    if (!bases.hasBase(taskNumber)) take(taskNumber, "previous");
    resumedAt.set(taskNumber, { commit: past.find(project, "current").commit, atMs });
    branches.change(taskNumber, ({ records }) => {
      records.push({ attempts: [], subject: BranchRecord.resumed, at: moment(atMs) });
    });
    past.writeHistory(project);
  }

  /** Возврат на нынешнем коммите: через 20 минут после того, как ветка на него перешла. */
  const resume = (taskNumber: string) =>
    resumeAt(taskNumber, past.find(ensureBranch(taskNumber), "current").atMs + 20 * minuteMs);

  /** Первая запись фабрики после возврата: через 10 минут после него. */
  function addRound(taskNumber: string) {
    const resumed = resumedAt.get(taskNumber);
    if (!resumed) throw new Error(`Сценарий не вернул задачу ${taskNumber} в работу`);
    const at = moment(resumed.atMs + 10 * minuteMs);
    branches.change(taskNumber, ({ records }) => {
      records.push({ attempts: [], subject: BranchRecord.round, at });
    });
  }

  /** Возврат, который старше любой записи истории ветки. */
  function resumeBeforeHistory(taskNumber: string) {
    take(taskNumber, "current");
    resumeAt(taskNumber, startMs - 100 * hourMs);
    addRound(taskNumber);
  }

  return {
    describeEarlier: past.describeEarlier,
    commitOf: (project: string, name: LawCommitName) => past.find(project, name).commit,
    moveOn: past.moveOn,
    take,
    resume,
    resumeBeforeHistory,
    addRound,
    resumeNow: (taskNumber: string) => resumeNow(branches, taskNumber),
    describeBase,
    takenAt: (taskNumber: string) => takenAt.get(taskNumber),
    resumedAt: (taskNumber: string) => resumedAt.get(taskNumber)?.commit,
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
