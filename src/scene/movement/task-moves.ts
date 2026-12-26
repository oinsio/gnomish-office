import type { ValueOf } from "../../shared/named-values.ts";
import {
  type CubeSpot,
  isAtStation,
  isSamePlace,
  PlaceKind,
  type StagedCube,
  type Staging,
} from "./staging.ts";

/** Кто делает дело: гном этой задачи, отдыхающий гном или гном, который входит в дверь. */
export const Doer = { owner: "owner", resting: "resting", newcomer: "newcomer" } as const;
export type Doer = ValueOf<typeof Doer>;

/** Кто несёт куб и какой гном потом остаётся при нём. */
type Handling = { carrier: Doer | null; keeper: Doer | null };

const { owner, resting, newcomer } = Doer;

/** Что случилось с задачей. */
export const TaskEvent = {
  /** Взята на первом этапе, и в цехе её не было. Куб появляется, когда к нему пришёл гном. */
  startedAnew: "startedAnew",
  /** Взята не на первом этапе, и её куба в цехе нет. */
  broughtToWork: "broughtToWork",
  /** Перешла на другой этап. */
  movedOn: "movedOn",
  /** Передана человеку. */
  handedOver: "handedOver",
  /** Из работы сразу стала чужой ждущей. */
  handedToOthers: "handedToOthers",
  foreignCame: "foreignCame",
  ownCame: "ownCame",
  ownTaken: "ownTaken",
  foreignTaken: "foreignTaken",
  ownGone: "ownGone",
  foreignGone: "foreignGone",
  /** Ушла из работы. */
  finished: "finished",
  /** Чужая ждущая задача стала своей. */
  becameOwn: "becameOwn",
  /** Своя ждущая задача стала чужой. */
  becameForeign: "becameForeign",
  /** Куб своей задачи можно перенести из стопки на место ожидания. */
  gotSpot: "gotSpot",
  /** Кубов в стопке стало меньше, и гном подходит к своему. */
  sankInPile: "sankInPile",
} as const;
export type TaskEvent = ValueOf<typeof TaskEvent>;

/** Кто что делает. Это таблица «Что видно в цехе после события» из `domain.md`. */
const handlings: Record<TaskEvent, Handling> = {
  startedAnew: { carrier: null, keeper: resting },
  broughtToWork: { carrier: newcomer, keeper: resting },
  movedOn: { carrier: owner, keeper: owner },
  handedOver: { carrier: owner, keeper: owner },
  handedToOthers: { carrier: owner, keeper: null },
  foreignCame: { carrier: newcomer, keeper: null },
  ownCame: { carrier: newcomer, keeper: newcomer },
  ownTaken: { carrier: owner, keeper: owner },
  foreignTaken: { carrier: resting, keeper: resting },
  ownGone: { carrier: newcomer, keeper: null },
  foreignGone: { carrier: newcomer, keeper: null },
  finished: { carrier: owner, keeper: null },
  becameOwn: { carrier: null, keeper: newcomer },
  becameForeign: { carrier: null, keeper: null },
  gotSpot: { carrier: owner, keeper: owner },
  sankInPile: { carrier: null, keeper: owner },
};

/** Что нужно сделать с кубом. Без `from` его в цехе ещё нет, а без `to` уже не будет. */
export type TaskMove = Handling & {
  taskNumber: string;
  event: TaskEvent;
  from: CubeSpot | undefined;
  to: CubeSpot | undefined;
};

function eventOfArrival({ place, hasGnome }: StagedCube): TaskEvent {
  if (!isAtStation(place)) return hasGnome ? TaskEvent.ownCame : TaskEvent.foreignCame;
  return place.stationIndex === 0 ? TaskEvent.startedAnew : TaskEvent.broughtToWork;
}

function eventOfDeparture({ place, hasGnome }: StagedCube): TaskEvent {
  if (isAtStation(place)) return TaskEvent.finished;
  return hasGnome ? TaskEvent.ownGone : TaskEvent.foreignGone;
}

/** Что случилось с задачей, которая ждала и ждёт дальше. Куб без гнома переставляется сам. */
function eventOfWaiting(before: StagedCube, after: StagedCube): TaskEvent | undefined {
  if (before.hasGnome !== after.hasGnome)
    return after.hasGnome ? TaskEvent.becameOwn : TaskEvent.becameForeign;
  if (!after.hasGnome || isSamePlace(before.place, after.place)) return undefined;
  return after.place.kind === PlaceKind.pile ? TaskEvent.sankInPile : TaskEvent.gotSpot;
}

/** Что случилось с задачей, которая была в работе и осталась в цехе. */
function eventOfWork(before: StagedCube, { place, hasGnome }: StagedCube): TaskEvent | undefined {
  if (!isAtStation(place)) return hasGnome ? TaskEvent.handedOver : TaskEvent.handedToOthers;
  return isSamePlace(before.place, place) ? undefined : TaskEvent.movedOn;
}

function eventBetween(before: StagedCube, after: StagedCube): TaskEvent | undefined {
  if (isAtStation(before.place)) return eventOfWork(before, after);
  if (!isAtStation(after.place)) return eventOfWaiting(before, after);
  return before.hasGnome ? TaskEvent.ownTaken : TaskEvent.foreignTaken;
}

function findEvent(before?: StagedCube, after?: StagedCube): TaskEvent | undefined {
  if (before && after) return eventBetween(before, after);
  if (after) return eventOfArrival(after);
  return before && eventOfDeparture(before);
}

// Requirement: scene/task-moves / Новая задача
// Requirement: scene/task-moves / Задача перешла на другой этап
// Requirement: scene/task-moves / Задача пришла не с первого этапа
// Requirement: scene/task-moves / Фабрика передала задачу человеку
// Requirement: scene/task-moves / Появилась чужая ждущая задача
// Requirement: scene/task-moves / Фабрика взяла ждущую задачу
// Requirement: scene/task-moves / Ждущая задача перестала ждать
// Requirement: scene/task-moves / Задача ушла из работы
/** Сравнивает две расстановки и говорит, что случилось с каждой задачей и кто что делает. */
export function findMoves(previous: Staging, next: Staging): TaskMove[] {
  const before = new Map(previous.cubes.map((cube) => [cube.taskNumber, cube]));
  const after = new Map(next.cubes.map((cube) => [cube.taskNumber, cube]));
  return [...new Set([...before.keys(), ...after.keys()])].flatMap((taskNumber) => {
    const from = before.get(taskNumber);
    const to = after.get(taskNumber);
    const event = findEvent(from, to);
    if (!event) return [];
    return [{ taskNumber, event, ...handlings[event], from: from?.place, to: to?.place }];
  });
}
