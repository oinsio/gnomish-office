import type { ValueOf } from "../../shared/named-values.ts";
import { StopReason } from "../../workshop/awaiting-task.ts";
import type { Headcount } from "../../workshop/staff.ts";
import type { StageWork } from "../../workshop/stage-progress.ts";
import { byTaskNumber } from "../../workshop/task-order.ts";
import {
  Ownership,
  type TaskAtStation,
  type WaitingTask,
  type WorkshopSituation,
} from "../../workshop/workshop-situation.ts";
import type { FloorPlan } from "../plan/floor-plan.ts";
import type { SignRole } from "../roles.ts";

/** На чём стоит куб. */
export const PlaceKind = {
  bench: "bench",
  floor: "floor",
  waiting: "waiting",
  pile: "pile",
} as const;
export type PlaceKind = ValueOf<typeof PlaceKind>;

/** Место куба на участке. Номера участка и места считаются с нуля. */
type StationPlace = {
  kind: typeof PlaceKind.bench | typeof PlaceKind.floor;
  stationIndex: number;
  index: number;
};
/** Место ожидания или место в стопках, если считать их кубы по порядку. */
type WaitingPlace = {
  kind: typeof PlaceKind.waiting | typeof PlaceKind.pile;
  index: number;
};
export type CubeSpot = StationPlace | WaitingPlace;

export type StagedCube = {
  taskNumber: string;
  place: CubeSpot;
  sign: SignRole | undefined;
  /** Есть ли у куба гном: он работает над задачей или ждёт рядом с ней. */
  hasGnome: boolean;
};

/** Расстановка: где стоит каждый куб, что происходит у куба и сколько персонажей отдыхает. */
export type Staging = {
  cubes: StagedCube[];
  /** Ход работы у задач, кубы которых стоят на участках. Ключами служат номера задач. */
  works: Record<string, StageWork>;
  /** Задачи в работе, которым на участке не хватило ни верстака, ни места на полу. */
  withoutPlace: string[];
  /** Сколько персонажей каждой роли отдыхает. Каждый на своём месте отдыха. */
  resting: Headcount;
  /** Гномов нет, если неизвестно, какие задачи в работе. */
  isPeopled: boolean;
  /** Известно ли, какие задачи ждут. */
  isAwaitingKnown: boolean;
};

export const isAtStation = (place: CubeSpot): place is StationPlace =>
  place.kind === PlaceKind.bench || place.kind === PlaceKind.floor;

export const isSamePlace = (first: CubeSpot, second: CubeSpot): boolean =>
  first.kind === second.kind &&
  first.index === second.index &&
  (!isAtStation(first) || !isAtStation(second) || first.stationIndex === second.stationIndex);

const signs: Record<StopReason, SignRole> = {
  [StopReason.escalation]: "escalationSign",
  [StopReason.infra]: "infraSign",
  [StopReason.checkpoint]: "checkpointSign",
};

type Placed<Task, Place> = { task: Task; place: Place | undefined };

/** Раздаёт свободные места по порядку. Кому не хватило, остаётся без места. */
function handOut<Task, Place extends CubeSpot>(
  tasks: readonly Placed<Task, Place>[],
  places: readonly Place[],
): Placed<Task, Place>[] {
  const taken = tasks.flatMap(({ place }) => place ?? []);
  const free = places.filter((place) => !taken.some((other) => isSamePlace(other, place)));
  return tasks.map(({ task, place }) => ({ task, place: place ?? free.shift() }));
}

/** Расставляет задачи одного участка: сначала по верстакам, потом на полу. */
function stageStation(
  tasks: readonly TaskAtStation[],
  { stations }: FloorPlan,
  placeBefore: (taskNumber: string) => CubeSpot | undefined,
): Placed<TaskAtStation, StationPlace>[] {
  const stationIndex = tasks[0]?.stationIndex ?? 0;
  const { benches = [], floorSeats = [] } = stations[stationIndex] ?? {};
  const places = [
    ...benches.map((_, index) => ({ kind: PlaceKind.bench, stationIndex, index })),
    ...floorSeats.map((_, index) => ({ kind: PlaceKind.floor, stationIndex, index })),
  ];
  const standing = tasks.map((task) => {
    const place = placeBefore(task.taskNumber);
    const isSameStation = place && isAtStation(place) && place.stationIndex === stationIndex;
    return { task, place: isSameStation ? place : undefined };
  });
  return handOut(standing, places);
}

/** Свои задачи раньше чужих, а среди равных раньше та, у которой номер меньше. */
function byPriority(first: WaitingTask, second: WaitingTask): number {
  const isOwn = ({ ownership }: WaitingTask) => Number(ownership === Ownership.own);
  return isOwn(second) - isOwn(first) || byTaskNumber(first, second);
}

/** Расставляет ждущие задачи: сначала по местам ожидания, потом в стопки. */
function stageWaiting(
  tasks: readonly WaitingTask[],
  { waitingSpots }: FloorPlan,
  placeBefore: (taskNumber: string) => CubeSpot | undefined,
): Placed<WaitingTask, WaitingPlace>[] {
  const placeOf = ({ taskNumber }: WaitingTask, kind: PlaceKind) => {
    const place = placeBefore(taskNumber);
    return place?.kind === kind && !isAtStation(place) ? place : undefined;
  };
  const inTurn = tasks
    .toSorted(byPriority)
    .map((task) => ({ task, place: placeOf(task, PlaceKind.waiting) }));
  const spots = waitingSpots.map((_, index) => ({ kind: PlaceKind.waiting, index }));
  const settled = handOut(inTurn, spots);
  // Кто уже стоял в стопках, остаётся в прежнем порядке, а новые кубы ложатся сверху.
  const orderInPiles = (task: WaitingTask) =>
    placeOf(task, PlaceKind.pile)?.index ?? Number.MAX_SAFE_INTEGER;
  const piled = settled
    .filter(({ place }) => !place)
    .sort((first, second) => orderInPiles(first.task) - orderInPiles(second.task))
    .map(({ task }, index) => ({ task, place: { kind: PlaceKind.pile, index } }));
  return [...settled.filter(({ place }) => place), ...piled];
}

const noneResting: Headcount = { worker: 0, kitten: 0, judge: 0, arbiter: 0 };

// Requirement: scene/task-cubes / Куб задачи в работе
// Requirement: scene/task-cubes / Куб ждущей задачи
// Requirement: scene/task-cubes / Знак причины
// Requirement: scene/workers / Отдыхающие гномы
/** Расставляет кубы и гномов. Прежняя расстановка нужна, чтобы кубы не перескакивали без причины. */
export function stageWorkshop(
  situation: WorkshopSituation,
  plan: FloorPlan,
  previous?: Staging,
): Staging {
  const { tasksAtStations, awaitingTasks, isWorkKnown, resting } = situation;
  const before = new Map(previous?.cubes.map(({ taskNumber, place }) => [taskNumber, place]));
  const placeBefore = (taskNumber: string) => before.get(taskNumber);

  const byStation = Map.groupBy(tasksAtStations, ({ stationIndex }) => stationIndex);
  const working = [...byStation.values()].flatMap((tasks) =>
    stageStation(tasks, plan, placeBefore),
  );
  const awaiting = stageWaiting(awaitingTasks, plan, placeBefore);
  return {
    cubes: [
      ...working.flatMap(({ task: { taskNumber }, place }) =>
        place ? [{ taskNumber, place, sign: undefined, hasGnome: true }] : [],
      ),
      ...awaiting.flatMap(({ task: { taskNumber, stopReason, ownership }, place }) => {
        const sign = stopReason ? signs[stopReason] : undefined;
        return place ? [{ taskNumber, place, sign, hasGnome: ownership === Ownership.own }] : [];
      }),
    ],
    works: Object.fromEntries(
      working.flatMap(({ task: { taskNumber, work }, place }) =>
        place && work ? [[taskNumber, work]] : [],
      ),
    ),
    withoutPlace: working.filter(({ place }) => !place).map(({ task }) => task.taskNumber),
    resting: {
      ...(resting ?? noneResting),
      worker: Math.min(resting?.worker ?? 0, plan.restSeats.worker.length),
    },
    isPeopled: isWorkKnown,
    isAwaitingKnown: situation.isAwaitingKnown,
  };
}
