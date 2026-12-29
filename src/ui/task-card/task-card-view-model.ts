import type { TFunction } from "i18next";
import type { Factory } from "../../observation/contract.ts";
import type { TaskDocuments } from "../../observation/documents-contract.ts";
import { type Clock, Temporal } from "../../shared/clock.ts";
import { LinkOutcome, linkToTask } from "../../tracker/task-link.ts";
import type { Pipeline } from "../../workshop/pipeline.ts";
import { Ownership } from "../../workshop/workshop-situation.ts";
import type { CardTask } from "../hall-window/opened-window.ts";
import { useLastKnown } from "../last-known.ts";
import type { OfficeRequests } from "../office-requests.ts";
import { describeDay, useWording } from "../wording.ts";
import type { TaskNews } from "../workshop/shown-situation.ts";
import { labelStation } from "../workshop/station-label.ts";
import { describeCurrentWork, type ShownTasks } from "../workshop/task-lines.ts";
import type { CardWording } from "./card-wording.ts";
import { findInHall, type HallKnowledge, Position } from "./hall-knowledge.ts";
import { useDocumentsReading, useKnownDocuments } from "./known-documents.ts";
import { describeExactMoment } from "./moment.ts";
import { nameStage } from "./stage-name.ts";
import { describeDocuments, type TaskDocumentsModel } from "./task-documents-view-model.ts";

export type TaskCardModel = {
  title: string;
  /** Название задачи. Его нет, пока оно неизвестно. */
  name: string | undefined;
  close: { text: string; act: () => void };
  /** Ссылка на страницу задачи или слова о том, что её нет. */
  tracker: { text: string; address: string | undefined } | undefined;
  /** Что сейчас с задачей, по одной строке на сведение. */
  facts: string[];
  /** Открывает окно этапа задачи. Кнопки нет, если этапа задачи в конвейере нет. */
  stageLaw: { text: string; act: () => void; isFocusWanted: boolean } | undefined;
  documents: TaskDocumentsModel;
};

type TaskCardSettings = TaskNews & {
  taskNumber: string;
  factory: Factory;
  pipeline: Pipeline;
  /** Задачи, которые сейчас показывает зал. Их нет, если фабрика остановлена. */
  shownTasks: ShownTasks | undefined;
  /** Документов нет, пока приложение ничего о них не прислало. */
  documents: TaskDocuments | undefined;
  requests: Pick<OfficeRequests, "showTask">;
  clock: Clock;
  close: () => void;
  /** Закрывает карточку и открывает вместо неё окно этапа задачи. */
  openStageLaw: (stage: string, task: CardTask) => void;
  /** Человек вернулся в карточку из окна этапа, которое открыл из неё. */
  isBackFromStage: boolean;
};

type InWork = Exclude<HallKnowledge, { position: typeof Position.waiting }>;
type Waiting = Extract<HallKnowledge, { position: typeof Position.waiting }>;

// Requirement: ui/task-card / Название и ссылка на трекер
function describeLink(taskId: string, t: TFunction): TaskCardModel["tracker"] {
  const link = linkToTask(taskId);
  return link.outcome === LinkOutcome.linked
    ? { text: t("taskCard.openInTracker"), address: link.address }
    : { text: t("taskCard.noTrackerLink"), address: undefined };
}

// Requirement: ui/task-card / Что карточка показывает сразу
function describeInWork(known: InWork, { t }: CardWording): string[] {
  const { stage, attempt } = known.task;
  const attemptText = t("taskCard.attempt", { attempt });
  if (known.position === Position.offPipeline) {
    return [t("taskCard.inWork"), t("taskCard.stageOffPipeline", { stage }), attemptText];
  }
  const { task, place } = known;
  return [
    t("taskCard.inWork"),
    t("taskCard.stage", { stage: labelStation(stage, task.stationIndex) }),
    attemptText,
    t("taskCard.now", { work: describeCurrentWork(task.work, place, t) }),
  ];
}

// Requirement: ui/task-card / Карточка ждущей задачи
function describeWaiting({ task, handedAt }: Waiting, wording: CardWording): string[] {
  const { t, pipeline, tellTime } = wording;
  const { stopReason } = task;
  const stage = task.ownership === Ownership.own ? task.stage : null;
  const time = handedAt && tellTime(handedAt);
  return [
    stopReason
      ? t("taskCard.waitingBecause", { reason: t(`awaiting.stopReason.${stopReason}`) })
      : t("taskCard.waiting"),
    ...(stage ? [t("taskCard.stoppedAt", { stage: nameStage(stage, pipeline) })] : []),
    ...(time ? [t("taskCard.waitingSince", { time })] : []),
  ];
}

const describeFacts = (known: HallKnowledge, wording: CardWording): string[] =>
  known.position === Position.waiting
    ? describeWaiting(known, wording)
    : describeInWork(known, wording);

// Requirement: ui/task-card / Кнопка «Закон этапа»
/** Этап, закон которого карточка предлагает открыть. У ждущей задачи это этап остановки. */
function findStageWithLaw(known: HallKnowledge, { stages }: Pipeline): string | undefined {
  if (known.position === Position.offPipeline) return undefined;
  const { task } = known;
  const stage = "stage" in task ? task.stage : null;
  return stages.some(({ name }) => name === stage) ? (stage ?? undefined) : undefined;
}

// Requirement: ui/task-card / Язык карточки
// Requirement: ui/task-card / Открытая карточка обновляется
export function useTaskCard(settings: TaskCardSettings): TaskCardModel {
  const { taskNumber, shownTasks, factory, pipeline, clock, close } = settings;
  const shared = useWording(clock);
  const { t } = shared;
  const known = useLastKnown(shownTasks && findInHall(taskNumber, shownTasks, settings, factory));
  const taskId = known?.task.taskId;
  useDocumentsReading(factory, taskId, settings.requests.showTask);
  const documents = useKnownDocuments(settings.documents, factory, taskId);
  const tellTime = (moment: string) =>
    describeExactMoment(Temporal.Instant.from(moment), clock.timeZone());
  const tellDay = (moment: string) => describeDay(Temporal.Instant.from(moment), shared);
  const wording = { t, pipeline, tellTime, tellDay };
  const isWaiting = known?.position === Position.waiting;
  const stage = known && findStageWithLaw(known, pipeline);
  const { taskId: cardTaskId } = known?.task ?? {};
  return {
    title: t("taskCard.title", { number: taskNumber }),
    name: documents.record?.title ?? (isWaiting ? known.title : undefined),
    close: { text: t("taskCard.close"), act: close },
    tracker: known && describeLink(known.task.taskId, t),
    facts: known ? describeFacts(known, wording) : [],
    stageLaw:
      stage && cardTaskId
        ? {
            text: t("taskCard.stageLaw"),
            act: () => settings.openStageLaw(stage, { taskId: cardTaskId, taskNumber }),
            isFocusWanted: settings.isBackFromStage,
          }
        : undefined,
    documents: describeDocuments(documents, isWaiting, wording),
  };
}
