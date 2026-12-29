import { Knowledge } from "../../observation/contract.ts";
import type { TaskLaws, TaskLawTrouble } from "../../observation/task-law-contract.ts";
import { byTaskNumber } from "../../workshop/task-order.ts";

/** Задача цеха: как её называет фабрика и как её номер видит человек. */
type NamedTask = { taskId: string; taskNumber: string };

/** Строка переключателя: один коммит закона и все задачи, которые по нему идут. */
export type LawRow = {
  commit: string;
  /** `null`, если приложение не узнало дату коммита. */
  committedAt: string | null;
  /** Номера задач в работе по возрастанию. */
  taskNumbers: string[];
  /** Номер ждущей задачи, из карточки которой открыто окно. Больше ждущих задач в строках нет. */
  waitingNumbers: string[];
};

export type LawSwitch = {
  /** Первая строка. Она есть всегда, даже когда по её коммиту не идёт ни одна задача. */
  forNewTasks: LawRow;
  /** Строки других коммитов от нового к старому. */
  others: LawRow[];
  /** Приложение ещё узнаёт закон хотя бы одной из этих задач. */
  isReading: boolean;
  /** Задачи, закон которых узнать не удалось. */
  unknown: { taskNumber: string; reason: TaskLawTrouble }[];
  /** Номера своих ждущих задач цеха по возрастанию. */
  waiting: string[];
  /** Коммит закона задачи, из карточки которой открыто окно. Его нет, пока он неизвестен. */
  cardTaskCommit: string | undefined;
};

type SwitchFacts = {
  /** Задачи, которые цех ведёт сейчас. */
  inProgress: readonly NamedTask[];
  /** Свои ждущие задачи цеха. */
  waiting: readonly NamedTask[];
  /** Что приложение узнало о законах задач этой фабрики. Пока оно молчит, сведений нет. */
  laws: TaskLaws[number] | undefined;
  /** Коммит, по которому пойдут новые задачи. */
  forNewTasks: { commit: string; committedAt: string };
  /** Задача, из карточки которой открыто окно. Если её нет в работе, она ждёт человека. */
  fromCard?: NamedTask | undefined;
};

type TaskWithLaw = {
  taskNumber: string;
  law: TaskLaws[number]["tasks"][number]["law"] | undefined;
};

const numbersBy = (commit: string, tasks: readonly TaskWithLaw[]) =>
  tasks.flatMap(({ taskNumber, law }) =>
    law?.state === Knowledge.known && law.commit === commit ? [taskNumber] : [],
  );

// Requirement: ui/stage-window / Переключатель закона
// Requirement: ui/stage-window / Окно этапа из карточки задачи
/** Складывает строки переключателя из задач цеха и их коммитов закона. */
export function describeLawSwitch(facts: SwitchFacts): LawSwitch {
  const { inProgress, laws, forNewTasks, fromCard } = facts;
  const withLaw = ({ taskId, taskNumber }: NamedTask): TaskWithLaw => ({
    taskNumber,
    law: laws?.tasks.find((told) => told.taskId === taskId)?.law,
  });
  const isInProgress = (task: NamedTask) => inProgress.some(({ taskId }) => taskId === task.taskId);
  const tasks = [...inProgress].sort(byTaskNumber).map(withLaw);
  const cardTask = fromCard && withLaw(fromCard);
  const waitingCard = fromCard && !isInProgress(fromCard) && cardTask ? [cardTask] : [];
  const describeRow = <Dated extends { commit: string }>(dated: Dated) => ({
    ...dated,
    taskNumbers: numbersBy(dated.commit, tasks),
    waitingNumbers: numbersBy(dated.commit, waitingCard),
  });
  const everyone = [...tasks, ...waitingCard];
  return {
    forNewTasks: describeRow(forNewTasks),
    others: (laws?.commits ?? [])
      .filter(({ commit }) => commit !== forNewTasks.commit)
      .map(describeRow)
      .filter((row) => row.taskNumbers.length + row.waitingNumbers.length > 0),
    isReading: everyone.some(({ law }) => law === undefined),
    unknown: everyone.flatMap(({ taskNumber, law }) =>
      law?.state === Knowledge.unknown ? [{ taskNumber, reason: law.reason }] : [],
    ),
    waiting: [...facts.waiting].sort(byTaskNumber).map(({ taskNumber }) => taskNumber),
    cardTaskCommit: cardTask?.law?.state === Knowledge.known ? cardTask.law.commit : undefined,
  };
}
