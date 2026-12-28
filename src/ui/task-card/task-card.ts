import { useState } from "react";
import { type AwaitingTasks, type Factory, isSameFactory } from "../../observation/contract.ts";
import type { PlaceKind } from "../../scene/workshop-staging.ts";
import type { TaskInProgress } from "../../workshop/task-in-progress.ts";
import {
  Ownership,
  type TaskAtStation,
  type WaitingTask,
} from "../../workshop/workshop-situation.ts";
import type { TaskNews } from "../workshop/shown-situation.ts";
import type { ShownTasks } from "../workshop/task-lines.ts";

// Requirement: ui/task-card / Окно карточки
/** Задача, карточка которой открыта. Она одна, поэтому двух карточек сразу не бывает. */
export function useOpenedTask() {
  const [taskNumber, setTaskNumber] = useState<string>();
  return { taskNumber, open: setTaskNumber, close: () => setTaskNumber(undefined) };
}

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

const awaitingListOf = (awaiting: AwaitingTasks | undefined, factory: Factory) => {
  const known = awaiting?.find((about) => isSameFactory(about.factory, factory))?.knowledge;
  return known && "list" in known ? known.list.tasks : [];
};

/** Находит задачу среди тех, которые показывает зал. */
export function findInHall(
  taskNumber: string,
  { situation, staging }: ShownTasks,
  { details, awaiting }: TaskNews,
  factory: Factory,
): HallKnowledge | undefined {
  const isSought = (about: { taskNumber: string }) => about.taskNumber === taskNumber;
  const atStation = situation.tasksAtStations.find(isSought);
  if (atStation) {
    const place = staging.cubes.find(isSought)?.place.kind;
    return { position: Position.atStation, task: atStation, place };
  }
  const offPipeline = situation.offPipelineTasks.find(isSought);
  if (offPipeline) return { position: Position.offPipeline, task: offPipeline };
  const waiting = situation.awaitingTasks.find(isSought);
  if (!waiting) return undefined;
  const about = details?.factories.find((known) => isSameFactory(known.factory, factory));
  const handed = waiting.ownership === Ownership.own && about?.handedTasks.find(isSought);
  return {
    position: Position.waiting,
    task: waiting,
    title: awaitingListOf(awaiting, factory).find(isSought)?.title,
    handedAt: handed ? handed.handedAt : undefined,
  };
}

// Requirement: ui/task-card / Задача ушла из цеха при открытой карточке
/** Последние известные сведения. Если новых нет, остаются прежние. */
export function useLastKnown<Value>(value: Value | undefined): Value | undefined {
  const [kept, setKept] = useState(value);
  if (value === undefined || JSON.stringify(value) === JSON.stringify(kept)) return kept;
  setKept(value);
  return value;
}
