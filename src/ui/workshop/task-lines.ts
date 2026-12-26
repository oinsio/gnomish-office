import type { TFunction } from "i18next";
import { PlaceKind, type Staging } from "../../scene/workshop-staging.ts";
import {
  Ownership,
  type TaskAtStation,
  type WaitingTask,
  type WorkshopSituation,
} from "../../workshop/workshop-situation.ts";

export type ShownTasks = { situation: WorkshopSituation; staging: Staging };

function describeWaiting(task: WaitingTask, place: PlaceKind | undefined, t: TFunction): string {
  const { taskNumber, stopReason } = task;
  const isOwn = task.ownership === Ownership.own;
  return [
    t("workshop.task.waiting", { number: taskNumber }),
    stopReason ? t(`awaiting.stopReason.${stopReason}`) : t("workshop.task.unknownReason"),
    ...(isOwn && task.stage ? [t("workshop.task.stoppedAt", { stage: task.stage })] : []),
    ...(isOwn ? [t("workshop.task.gnomeNearby")] : []),
    ...(place === PlaceKind.pile ? [t("workshop.task.inPile")] : []),
  ].join(", ");
}

function describeWork(task: TaskAtStation, place: PlaceKind | undefined, t: TFunction): string {
  const { taskNumber: number, stage, stationIndex } = task;
  const words = { number, station: stationIndex + 1, stage };
  if (place === PlaceKind.bench) return t("workshop.task.atBench", words);
  if (place === PlaceKind.floor) return t("workshop.task.onFloor", words);
  return t("workshop.task.withoutPlace", words);
}

function describeResting({ situation, staging }: ShownTasks, t: TFunction): string[] {
  if (!situation.isWorkKnown) return [];
  if (situation.restingWorkers === null) return [t("workshop.task.restingUnknown")];
  return [t("workshop.task.resting", { number: staging.resting })];
}

// Requirement: scene/task-cubes / Задачи для программы чтения с экрана
// Requirement: scene/task-cubes / Свежесть цеха
/** Строка о каждой задаче цеха: сначала ждущие, потом в работе. Последней идёт строка об отдыхающих. */
export function describeTasks(shown: ShownTasks, t: TFunction): string[] {
  const { situation, staging } = shown;
  const places = new Map(staging.cubes.map(({ taskNumber, place }) => [taskNumber, place.kind]));
  return [
    ...situation.awaitingTasks.map((task) => describeWaiting(task, places.get(task.taskNumber), t)),
    ...(situation.isAwaitingKnown ? [] : [t("workshop.task.awaitingUnknown")]),
    ...situation.tasksAtStations.map((task) => describeWork(task, places.get(task.taskNumber), t)),
    ...describeResting(shown, t),
  ];
}

// Requirement: scene/task-cubes / Строка о задаче вне конвейера
// Requirement: scene/task-cubes / Строка о неизвестных задачах в работе
/** Строки поверх цеха о том, чего в нём не показать. */
export const describeNotices = (situation: WorkshopSituation, t: TFunction): string[] => [
  ...(situation.isWorkKnown ? [] : [t("workshop.task.workUnknown")]),
  ...situation.offPipelineTasks.map(({ taskNumber: number, stage }) =>
    t("workshop.task.offPipeline", { number, stage }),
  ),
];
