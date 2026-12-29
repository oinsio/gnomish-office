import { writtenAttempt, writtenState, writtenTask } from "../fixtures/written-documents.ts";
import type { HumanComputer } from "./human-computer.ts";
import type { ProjectPipelines } from "./project-pipelines.ts";
import type { NamedAttempt } from "./task-document-values.ts";
import { numberOfTask } from "./task-number.ts";

const ownBranches = "refs/heads/";
const serverCopies = "refs/remotes/origin/";

type Attempt = ReturnType<typeof writtenAttempt>;

/**
 * Одна запись состояния: попытки или испорченный текст. Название и время коммита названы, если
 * сценарию важно, о чём запись и когда она сделана.
 */
type StateRecord = { attempts: Attempt[]; damaged?: string; subject?: string; at?: string };

/** Ветка задачи, какой её описал сценарий. */
type TaskBranch = {
  taskId: string;
  clone: string;
  ref: string;
  /** Чем документ задачи отличается от обычного. */
  task: Record<string, unknown>;
  damagedTask?: string;
  records: StateRecord[];
  /** Время последнего коммита, если сценарий его назвал. */
  committedAt?: string;
};

/** Название ветки, как его строит фабрика. Идентификаторы в сценариях простые. */
const branchNameOf = (taskId: string) => `gnomish/${taskId.replaceAll(/[:/#]/g, "-")}`;

function filesOf({ taskId, task, damagedTask }: TaskBranch, record: StateRecord) {
  return new Map([
    [".gnomish-task/task.json", damagedTask ?? JSON.stringify(writtenTask(taskId, task))],
    [".gnomish-task/state.json", record.damaged ?? JSON.stringify(writtenState(record.attempts))],
  ]);
}

/** Записывает ветки в хранилища Git. */
function createBranchWriting(computer: HumanComputer, pipelines: ProjectPipelines) {
  /** Записывает ветку заново: по одному коммиту на каждую запись состояния. */
  function write(branch: TaskBranch) {
    const { git } = pipelines.open(branch.clone);
    git.removeRef(branch.ref);
    for (const [index, record] of branch.records.entries()) {
      const isLast = index === branch.records.length - 1;
      const at = record.at ?? (isLast ? branch.committedAt : undefined);
      git.addCommit(branch.ref, filesOf(branch, record), at, record.subject);
    }
    computer.remember(branch.clone);
  }

  /** Добавляет в ветку коммит с последней записью состояния. */
  function writeNext(branch: TaskBranch) {
    const record = branch.records.at(-1) ?? { attempts: [] };
    const { git } = pipelines.open(branch.clone);
    git.addCommit(branch.ref, filesOf(branch, record), record.at, record.subject);
  }

  /** Ветка задачи, из которой фабрика убрала документы. */
  function addWithoutDocuments(clone: string, taskId: string) {
    const ref = `${ownBranches}${branchNameOf(taskId)}`;
    pipelines.open(clone).git.addCommit(ref, new Map([["README.md", "Пекарня\n"]]));
    computer.remember(clone);
  }

  return { write, writeNext, addWithoutDocuments };
}

type Change = (taskNumber: string, act: (branch: TaskBranch) => void) => void;

/** Попытки в записях состояния. `change` правит ветку до чтения, `commitNext` делает новый коммит. */
function createAttemptWriting(change: Change, commitNext: Change) {
  const writeAttempt = (
    { taskId }: TaskBranch,
    { stage, round, result, startedAt }: NamedAttempt,
  ) => writtenAttempt(taskId, stage, round, { result, startedAt });

  function setRecord(taskNumber: string, index: number, record: StateRecord) {
    change(taskNumber, ({ records }) => {
      records[index] = record;
    });
  }

  const setAttempt = (taskNumber: string, index: number, attempt: NamedAttempt) =>
    change(taskNumber, (branch) => {
      branch.records[index] = { attempts: [writeAttempt(branch, attempt)] };
    });

  const commitAttempt = (taskNumber: string, attempt: NamedAttempt) =>
    commitNext(taskNumber, (branch) => {
      branch.records.push({ attempts: [writeAttempt(branch, attempt)] });
    });

  /** Попытка с этим номером из самой поздней записи, в которой она есть. */
  function changeAttempt(taskNumber: string, round: number, act: (attempt: Attempt) => void) {
    change(taskNumber, ({ records }) => {
      const attempt = records
        .flatMap(({ attempts }) => attempts)
        .findLast((known) => known.round === round);
      if (!attempt) throw new Error(`У задачи ${taskNumber} нет попытки ${round}`);
      act(attempt);
    });
  }

  /** Попытки с номерами от нуля, каждая записана отдельным коммитом. */
  const setManyAttempts = (taskNumber: string, stage: string, count: number) =>
    change(taskNumber, (branch) => {
      branch.records = Array.from({ length: count }, (_, round) => ({
        attempts: [
          writeAttempt(branch, { stage, round, result: "qualityFailure", startedAt: null }),
        ],
      }));
    });

  return { setRecord, setAttempt, setManyAttempts, changeAttempt, commitAttempt };
}

/** Копии веток с сервера. */
function createServerCopies(
  branches: Map<string, TaskBranch>,
  add: (clone: string, taskId: string, changed: Partial<TaskBranch>) => TaskBranch,
  write: (branch: TaskBranch) => void,
) {
  let lastCopy: TaskBranch | undefined;

  /** Копия ветки с сервера. Если своей ветки нет, дальше сценарий говорит о копии. */
  function addServerCopy(clone: string, taskId: string, title: string) {
    const ref = `${serverCopies}${branchNameOf(taskId)}`;
    const copy = add(clone, taskId, { ref, task: { title } });
    lastCopy = copy;
    if (!branches.has(numberOfTask(taskId))) branches.set(numberOfTask(taskId), copy);
  }

  function dateLastCopy(moment: string) {
    if (!lastCopy) throw new Error("Сценарий не описал копию ветки с сервера");
    lastCopy.committedAt = moment;
    write(lastCopy);
  }

  return { addServerCopy, dateLastCopy };
}

/** Ветки задач с документами, которые фабрика записала в клонах. */
export function createTaskBranches(computer: HumanComputer, pipelines: ProjectPipelines) {
  const { write, writeNext, addWithoutDocuments } = createBranchWriting(computer, pipelines);
  const branches = new Map<string, TaskBranch>();
  let lastChanged = "";

  function find(taskNumber: string): TaskBranch {
    const branch = branches.get(taskNumber);
    if (!branch) throw new Error(`Сценарий не описал ветку задачи ${taskNumber}`);
    return branch;
  }

  function add(clone: string, taskId: string, changed: Partial<TaskBranch> = {}) {
    const branch: TaskBranch = {
      taskId,
      clone,
      ref: `${ownBranches}${branchNameOf(taskId)}`,
      task: {},
      records: [{ attempts: [] }],
      ...changed,
    };
    write(branch);
    return branch;
  }

  /** Ветка, о которой дальше говорит сценарий. */
  function addOwn(clone: string, taskId: string, name = branchNameOf(taskId)) {
    branches.set(numberOfTask(taskId), add(clone, taskId, { ref: `${ownBranches}${name}` }));
  }

  /** Меняет описание ветки до того, как её увидит приложение. */
  function change(taskNumber: string, act: (branch: TaskBranch) => void) {
    const branch = find(taskNumber);
    lastChanged = taskNumber;
    act(branch);
    write(branch);
  }

  /** Фабрика делает в ветке ещё один коммит. */
  function commitNext(taskNumber: string, act: (branch: TaskBranch) => void) {
    const branch = find(taskNumber);
    act(branch);
    writeNext(branch);
  }

  /** Ветка задачи, о которой сценарий говорит, не называя её саму. Если её нет, появляется своя. */
  function ensureOwn(clone: string, taskId: string) {
    if (!branches.has(numberOfTask(taskId))) addOwn(clone, taskId);
  }

  return {
    addOwn,
    ensureOwn,
    findDescribed: (taskNumber: string) => branches.get(taskNumber),
    addWithoutDocuments,
    change,
    /** Меняет ветку, о которой говорил предыдущий шаг. */
    changeLast: (act: (branch: TaskBranch) => void) => change(lastChanged, act),
    commitNext,
    ...createServerCopies(branches, add, write),
    ...createAttemptWriting(change, commitNext),
  };
}

export type TaskBranches = ReturnType<typeof createTaskBranches>;
