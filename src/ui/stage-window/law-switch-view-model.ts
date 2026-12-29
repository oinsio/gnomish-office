import { Knowledge } from "../../observation/contract.ts";
import { LawStageTrouble } from "../../observation/law-contract.ts";
import { describeCommit, shortCommit, type Wording } from "../wording.ts";
import type { LawRow, LawSwitch } from "./law-switch.ts";
import type { useStageWindow } from "./stage-window.ts";

type Window = ReturnType<typeof useStageWindow>;

/** Первые знаки коммита и его день. Дня нет, если приложение его не узнало. */
const describeRowCommit = ({ commit, committedAt }: LawRow, wording: Wording) =>
  committedAt === null ? shortCommit(commit) : describeCommit({ commit, committedAt }, wording);

/** Строка переключателя, как её видит человек. */
export type LawRowModel = {
  /** Коммит строки. По нему строки различает страница. */
  id: string;
  text: string;
  /** Первые знаки коммита и его дата, если она известна. */
  commit: string;
  isChosen: boolean;
  choose: () => void;
};

export type LawSwitchModel = {
  /** Как группу строк называет программа чтения с экрана. */
  label: string;
  /** Строк нет, когда все задачи идут по закону для новых задач. */
  rows: LawRowModel[];
  /** Слова под переключателем: о чтении законов, о ждущих задачах и о неизвестных законах. */
  notes: string[];
  /** Слова на месте разделов, когда закон выбранной строки показать нельзя или он ещё читается. */
  instead: string | undefined;
};

/** Чей это закон: новых задач или задач в работе. У строки одной ждущей задачи этих слов нет. */
function describeOwners({ taskNumbers }: LawRow, isForNewTasks: boolean, { t }: Wording) {
  const tasks = taskNumbers.join(", ");
  if (!isForNewTasks) return tasks && t("stageWindow.lawSwitch.tasks", { tasks });
  return tasks
    ? t("stageWindow.lawSwitch.forNewTasksWithTasks", { tasks })
    : t("stageWindow.lawSwitch.forNewTasks");
}

/** Слова строки: чей это закон и какая задача по нему ждёт человека. */
function describeRowText(row: LawRow, isForNewTasks: boolean, wording: Wording) {
  const waiting = row.waitingNumbers.map((task) =>
    wording.t("stageWindow.lawSwitch.waitingTask", { task }),
  );
  return [describeOwners(row, isForNewTasks, wording), ...waiting].filter(Boolean).join(". ");
}

function describeRows({ lawSwitch, taskLaw, choose }: Window, wording: Wording): LawRowModel[] {
  if (!lawSwitch || lawSwitch.others.length === 0) return [];
  const { forNewTasks, others } = lawSwitch;
  const first = {
    id: forNewTasks.commit,
    text: describeRowText(forNewTasks, true, wording),
    commit: describeRowCommit(forNewTasks, wording),
    isChosen: taskLaw === undefined,
    choose: () => choose(undefined),
  };
  const rest = others.map((row) => ({
    id: row.commit,
    text: describeRowText(row, false, wording),
    commit: describeRowCommit(row, wording),
    isChosen: taskLaw?.commit === row.commit,
    choose: () => choose(row.commit),
  }));
  return [first, ...rest];
}

// Requirement: ui/stage-window / Этапа нет в выбранном законе
/** Что окно пишет на месте разделов, пока закон задачи читается или показать его нельзя. */
function describeInstead(taskLaw: Window["taskLaw"], stage: string, { t }: Wording) {
  if (!taskLaw) return undefined;
  const { answer } = taskLaw;
  const commit = shortCommit(taskLaw.commit);
  if (!answer) return t("stageWindow.reading");
  if ("outcome" in answer) return t("stageWindow.trouble.noAnswer");
  if (answer.state === Knowledge.known) {
    return answer.stage ? undefined : t("stageWindow.lawSwitch.noStage", { stage });
  }
  return answer.trouble.reason === LawStageTrouble.commitMissing
    ? t("stageWindow.lawSwitch.commitMissing", { commit })
    : t("stageWindow.lawSwitch.unread", { commit });
}

// Requirement: ui/stage-window / Этап такой же, как в законе для новых задач
const isSameStage = (taskLaw: Window["taskLaw"]) => {
  const answer = taskLaw?.answer;
  return answer !== undefined && "state" in answer && answer.state === Knowledge.known
    ? answer.isSame
    : false;
};

// Requirement: ui/stage-window / Ждущая задача и неизвестный закон
// Requirement: ui/stage-window / Переключателя нет, когда закон один
function describeNotes(
  lawSwitch: LawSwitch | undefined,
  taskLaw: Window["taskLaw"],
  wording: Wording,
) {
  if (!lawSwitch) return [];
  const { t } = wording;
  const { forNewTasks, others } = lawSwitch;
  // Без других строк переключателя нет, а о ждущей задаче из карточки сказать всё равно нужно.
  const isWaitingOnOnlyLaw = others.length === 0 && forNewTasks.waitingNumbers.length > 0;
  return [
    ...(isWaitingOnOnlyLaw ? [describeRowText(forNewTasks, true, wording)] : []),
    ...(lawSwitch.isReading ? [t("stageWindow.lawSwitch.reading")] : []),
    ...(isSameStage(taskLaw) ? [t("stageWindow.lawSwitch.sameStage")] : []),
    ...lawSwitch.waiting.map((task) => t("stageWindow.lawSwitch.waiting", { task })),
    ...lawSwitch.unknown.map(({ taskNumber, reason }) =>
      t("stageWindow.lawSwitch.unknown", {
        task: taskNumber,
        reason: t(`stageWindow.lawSwitch.reason.${reason}`),
      }),
    ),
  ];
}

// Requirement: ui/stage-window / Переключатель с клавиатуры и на языке интерфейса
export function describeLawSwitchModel(
  window: Window,
  stage: string,
  wording: Wording,
): LawSwitchModel {
  return {
    label: wording.t("stageWindow.lawSwitch.label"),
    rows: describeRows(window, wording),
    notes: describeNotes(window.lawSwitch, window.taskLaw, wording),
    instead: describeInstead(window.taskLaw, stage, wording),
  };
}
