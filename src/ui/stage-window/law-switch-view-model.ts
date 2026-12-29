import { Knowledge } from "../../observation/contract.ts";
import { LawStageTrouble } from "../../observation/law-contract.ts";
import { describeCommit, shortCommit, type Wording } from "../wording.ts";
import type { LawRow, LawSwitch } from "./law-switch.ts";
import type { useStageWindow } from "./stage-window.ts";

type Window = ReturnType<typeof useStageWindow>;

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

const describeRowCommit = ({ commit, committedAt }: LawRow, wording: Wording) =>
  committedAt === null ? shortCommit(commit) : describeCommit({ commit, committedAt }, wording);

function describeRows({ lawSwitch, taskLaw, choose }: Window, wording: Wording): LawRowModel[] {
  if (!lawSwitch || lawSwitch.others.length === 0) return [];
  const { t } = wording;
  const { forNewTasks, others } = lawSwitch;
  const firstTasks = forNewTasks.taskNumbers.join(", ");
  const first = {
    id: forNewTasks.commit,
    text: firstTasks
      ? t("stageWindow.lawSwitch.forNewTasksWithTasks", { tasks: firstTasks })
      : t("stageWindow.lawSwitch.forNewTasks"),
    commit: describeRowCommit(forNewTasks, wording),
    isChosen: taskLaw === undefined,
    choose: () => choose(undefined),
  };
  const rest = others.map((row) => ({
    id: row.commit,
    text: t("stageWindow.lawSwitch.tasks", { tasks: row.taskNumbers.join(", ") }),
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
  { t }: Wording,
) {
  if (!lawSwitch) return [];
  return [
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
