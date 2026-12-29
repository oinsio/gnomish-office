import { Knowledge } from "../../observation/contract.ts";
import type { TaskLaws, TaskLawTrouble } from "../../observation/task-law-contract.ts";
import { byTaskNumber } from "../../workshop/task-order.ts";

/** Задача цеха: как её называет фабрика и как её номер видит человек. */
type NamedTask = { taskId: string; taskNumber: string };

/** Строка переключателя: один коммит закона и все задачи в работе, которые по нему идут. */
export type LawRow = {
  commit: string;
  /** `null`, если приложение не узнало дату коммита. */
  committedAt: string | null;
  /** Номера задач по возрастанию. */
  taskNumbers: string[];
};

export type LawSwitch = {
  /** Первая строка. Она есть всегда, даже когда по её коммиту не идёт ни одна задача. */
  forNewTasks: LawRow;
  /** Строки других коммитов от нового к старому. */
  others: LawRow[];
  /** Приложение ещё узнаёт закон хотя бы одной задачи в работе. */
  isReading: boolean;
  /** Задачи в работе, закон которых узнать не удалось. */
  unknown: { taskNumber: string; reason: TaskLawTrouble }[];
  /** Номера своих ждущих задач цеха по возрастанию. */
  waiting: string[];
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
};

// Requirement: ui/stage-window / Переключатель закона
/** Складывает строки переключателя из задач цеха и их коммитов закона. */
export function describeLawSwitch({
  inProgress,
  waiting,
  laws,
  forNewTasks,
}: SwitchFacts): LawSwitch {
  const tasks = [...inProgress].sort(byTaskNumber).map(({ taskId, taskNumber }) => ({
    taskNumber,
    law: laws?.tasks.find((told) => told.taskId === taskId)?.law,
  }));
  const numbersBy = (commit: string) =>
    tasks.flatMap(({ taskNumber, law }) =>
      law?.state === Knowledge.known && law.commit === commit ? [taskNumber] : [],
    );
  const others = (laws?.commits ?? [])
    .filter(({ commit }) => commit !== forNewTasks.commit)
    .map((dated) => ({ ...dated, taskNumbers: numbersBy(dated.commit) }))
    .filter(({ taskNumbers }) => taskNumbers.length > 0);
  return {
    forNewTasks: { ...forNewTasks, taskNumbers: numbersBy(forNewTasks.commit) },
    others,
    isReading: tasks.some(({ law }) => law === undefined),
    unknown: tasks.flatMap(({ taskNumber, law }) =>
      law?.state === Knowledge.unknown ? [{ taskNumber, reason: law.reason }] : [],
    ),
    waiting: [...waiting].sort(byTaskNumber).map(({ taskNumber }) => taskNumber),
  };
}
