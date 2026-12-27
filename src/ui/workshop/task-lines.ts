import type { TFunction } from "i18next";
import { PlaceKind, type Staging } from "../../scene/workshop-staging.ts";
import { Role } from "../../workshop/staff.ts";
import { StageProgress, type StageWork } from "../../workshop/stage-progress.ts";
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

// Requirement: scene/task-cubes / Слова о ходе этапа
// Requirement: scene/task-cubes / Слова о ходе этапа на языке интерфейса
/** Чем заняты те, кто проверяет или выбирает. Пока работает гном, сказать о них нечего. */
function describeProgress(work: StageWork, t: TFunction): string[] {
  if (work.progress === StageProgress.working) return [];
  if (work.progress === StageProgress.deciding) return [t("workshop.task.deciding")];
  return [
    t("workshop.task.verifying"),
    ...work.checkers.map(({ keeper, activity }) =>
      t(`workshop.task.checker.${keeper}.${activity}`),
    ),
    ...(work.lastOutcome ? [t(`workshop.task.lastCheck.${work.lastOutcome}`)] : []),
  ];
}

/** Где работает гном. Если места ему не хватило, об этом сказано при любом ходе этапа. */
function describeGnomePlace(progress: StageProgress, place: PlaceKind | undefined, t: TFunction) {
  if (!place) return [t("workshop.task.withoutPlace")];
  if (progress !== StageProgress.working) return [];
  return [t(place === PlaceKind.bench ? "workshop.task.atBench" : "workshop.task.onFloor")];
}

function describeWork(task: TaskAtStation, place: PlaceKind | undefined, t: TFunction): string {
  const { taskNumber: number, stage, stationIndex, work } = task;
  return [
    t("workshop.task.atStation", { number, station: stationIndex + 1, stage }),
    ...describeProgress(work, t),
    ...describeGnomePlace(work.progress, place, t),
  ].join(", ");
}

/** В каком порядке названы отдыхающие. */
const restingOrder = [Role.worker, Role.kitten, Role.judge, Role.arbiter];

function describeResting({ situation, staging }: ShownTasks, t: TFunction): string[] {
  if (!situation.isWorkKnown) return [];
  return restingOrder.map((role) =>
    role === Role.worker && situation.resting?.worker === null
      ? t("workshop.task.restingUnknown")
      : t(`workshop.task.resting.${role}`, { number: staging.resting[role] }),
  );
}

// Requirement: scene/task-cubes / Задачи для программы чтения с экрана
// Requirement: scene/task-cubes / Свежесть цеха
/** Строка о каждой задаче цеха: сначала ждущие, потом в работе. Последними идут отдыхающие. */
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
