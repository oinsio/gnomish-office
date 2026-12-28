import { type Factory, isSameFactory } from "../../observation/contract.ts";
import type { PlaceKind } from "../../scene/workshop-staging.ts";
import type { TaskInProgress } from "../../workshop/task-in-progress.ts";
import {
  Ownership,
  type TaskAtStation,
  type WaitingTask,
} from "../../workshop/workshop-situation.ts";
import { findAwaitingList, type TaskNews } from "../workshop/shown-situation.ts";
import type { ShownTasks } from "../workshop/task-lines.ts";

/** Где задача стоит в зале. */
export const Position = {
  atStation: "atStation",
  offPipeline: "offPipeline",
  waiting: "waiting",
} as const;

/** Что зал знает о задаче. */
export type HallKnowledge =
  | {
      position: typeof Position.atStation;
      task: TaskAtStation;
      /** На чём стоит куб. Места нет, если на участке его не хватило. */
      place: PlaceKind | undefined;
    }
  | { position: typeof Position.offPipeline; task: TaskInProgress }
  | {
      position: typeof Position.waiting;
      task: WaitingTask;
      /** Название из списка задач в ожидании. */
      title: string | undefined;
      /** Когда фабрика этого цеха передала задачу человеку. У чужой задачи это неизвестно. */
      handedAt: string | undefined;
    };

const isAbout = (taskNumber: string) => (known: { taskNumber: string }) =>
  known.taskNumber === taskNumber;

/** Дополняет ждущую задачу тем, что о ней знают список и журнал, а зал не показывает. */
function describeWaiting(
  task: WaitingTask,
  { details, awaiting }: TaskNews,
  factory: Factory,
): HallKnowledge {
  const isSought = isAbout(task.taskNumber);
  const known = details?.factories.find((about) => isSameFactory(about.factory, factory));
  const isOwn = task.ownership === Ownership.own;
  return {
    position: Position.waiting,
    task,
    title: findAwaitingList(awaiting, factory)?.list.tasks.find(isSought)?.title,
    handedAt: isOwn ? known?.handedTasks.find(isSought)?.handedAt : undefined,
  };
}

/** Находит задачу среди тех, которые показывает зал. */
export function findInHall(
  taskNumber: string,
  { situation, staging }: ShownTasks,
  news: TaskNews,
  factory: Factory,
): HallKnowledge | undefined {
  const isSought = isAbout(taskNumber);
  const atStation = situation.tasksAtStations.find(isSought);
  if (atStation) {
    const place = staging.cubes.find(isSought)?.place.kind;
    return { position: Position.atStation, task: atStation, place };
  }
  const offPipeline = situation.offPipelineTasks.find(isSought);
  if (offPipeline) return { position: Position.offPipeline, task: offPipeline };
  const waiting = situation.awaitingTasks.find(isSought);
  return waiting && describeWaiting(waiting, news, factory);
}
