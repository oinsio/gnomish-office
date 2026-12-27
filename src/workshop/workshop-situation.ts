import { Temporal } from "../shared/clock.ts";
import type { AwaitingTask, StopReason } from "./awaiting-task.ts";
import { FactoryStatus } from "./factory-status.ts";
import type { HandedTask } from "./handed-task.ts";
import { CheckKeeper, type Pipeline } from "./pipeline.ts";
import { countResting, type Headcount, type Resting } from "./staff.ts";
import { describeStageWork, StageProgress, type StageWork } from "./stage-progress.ts";
import type { FollowedTask, TaskInProgress } from "./task-in-progress.ts";
import { byTaskNumber } from "./task-order.ts";
import type { WorkLimit } from "./work-limit.ts";

/** Сведения, из которых складывается обстановка в цехе. */
export type WorkshopFacts = {
  /** `null`, если состояние неизвестно. */
  factoryStatus: FactoryStatus | null;
  pipeline: Pipeline;
  workLimit: WorkLimit;
  /** `null`, если неизвестно, какие задачи фабрика ведёт. */
  tasksInProgress: readonly FollowedTask[] | null;
  /** `null`, если число мест для задач неизвестно. */
  slotCount: number | null;
  handedTasks: readonly HandedTask[];
  /** `null`, если список задач в ожидании неизвестен. */
  awaitingTasks: readonly AwaitingTask[] | null;
  /** Когда получен список. Если его нет, с какого момента работает приложение. */
  awaitingKnownAt: Temporal.Instant;
};

/** Задача в работе, этап которой есть в конвейере. При ней один работник. */
export type TaskAtStation = TaskInProgress & {
  work: StageWork;
  /** Номер участка в конвейере, считая с нуля. */
  stationIndex: number;
};

/** Чья ждущая задача: её остановила фабрика этого цеха или другая. */
export const Ownership = { own: "own", foreign: "foreign" } as const;

/** Ждущая задача. Рядом со своей ждёт один работник, рядом с чужой никого нет. */
export type WaitingTask = { taskNumber: string; stopReason: StopReason | null } & (
  | { ownership: typeof Ownership.own; stage: string | null }
  | { ownership: typeof Ownership.foreign }
);

/** Положения всех задач цеха и занятия работников. Задачи идут по возрастанию номера. */
export type WorkshopSituation = {
  /** Известно ли, какие задачи фабрика ведёт. */
  isWorkKnown: boolean;
  tasksAtStations: TaskAtStation[];
  /** Задачи в работе, этапа которых в конвейере нет. */
  offPipelineTasks: TaskInProgress[];
  /** Известно ли, какие задачи ждут человека. */
  isAwaitingKnown: boolean;
  awaitingTasks: WaitingTask[];
  /** `null`, если неизвестно, какие задачи фабрика ведёт. */
  resting: Resting | null;
};

/** При каком состоянии фабрики в цехе есть задачи и работники. */
const showsWork: Record<FactoryStatus, boolean> = {
  [FactoryStatus.running]: true,
  [FactoryStatus.draining]: true,
  [FactoryStatus.stopping]: true,
  [FactoryStatus.stopped]: false,
  [FactoryStatus.unresponsive]: false,
};

/** Находит участок каждой задачи в работе. */
function placeAtStations(tasks: readonly FollowedTask[], { stages }: Pipeline) {
  const tasksAtStations: TaskAtStation[] = [];
  const offPipelineTasks: TaskInProgress[] = [];
  for (const { work, ...task } of tasks.toSorted(byTaskNumber)) {
    const stationIndex = stages.findIndex(({ name }) => name === task.stage);
    const stage = stages[stationIndex];
    if (!stage) {
      offPipelineTasks.push(task);
      continue;
    }
    // Конвейер на странице бывает новее хода этапа. Тогда о проверках ещё ничего не известно.
    const knownWork = work ?? describeStageWork(task, stage, []);
    tasksAtStations.push({ ...task, stationIndex, work: knownWork });
  }
  return { tasksAtStations, offPipelineTasks };
}

/** Сколько персонажей каждой роли занято. Работник есть и у задачи вне конвейера. */
function countBusy(
  tasks: readonly TaskInProgress[],
  atStations: readonly TaskAtStation[],
): Headcount {
  const countWith = (isBusy: (work: StageWork) => boolean) =>
    atStations.filter(({ work }) => isBusy(work)).length;
  const hasChecker = (sought: CheckKeeper) => (work: StageWork) =>
    work.checkers.some(({ keeper }) => keeper === sought);
  return {
    worker: tasks.length,
    kitten: countWith(hasChecker(CheckKeeper.kitten)),
    judge: countWith(hasChecker(CheckKeeper.judge)),
    arbiter: countWith(({ progress }) => progress === StageProgress.deciding),
  };
}

/** Кто ждёт человека, судя по списку и по журналу, и почему. */
function findWaiting({ awaitingTasks, awaitingKnownAt, handedTasks }: WorkshopFacts) {
  // Задачу, переданную до получения списка, список назвал бы сам, если бы она ещё ждала.
  const handedLater = handedTasks.filter(
    ({ handedAt }) => Temporal.Instant.compare(handedAt, awaitingKnownAt) >= 0,
  );
  const reasons = new Map<string, StopReason | null>();
  for (const { taskNumber, stopReason } of [...handedLater, ...(awaitingTasks ?? [])]) {
    reasons.set(taskNumber, stopReason);
  }
  return Array.from(reasons, ([taskNumber, stopReason]) => ({ taskNumber, stopReason }));
}

/** Описывает ждущие задачи. Когда о работниках ничего не известно, все они чужие на вид. */
function describeWaiting(facts: WorkshopFacts): WaitingTask[] {
  const { tasksInProgress, handedTasks } = facts;
  const busy = new Set(tasksInProgress?.map(({ taskNumber }) => taskNumber));
  const handedStages = new Map(handedTasks.map(({ taskNumber, stage }) => [taskNumber, stage]));
  const isOwn = (taskNumber: string) => tasksInProgress !== null && handedStages.has(taskNumber);
  return findWaiting(facts)
    .filter(({ taskNumber }) => !busy.has(taskNumber))
    .map(
      (task): WaitingTask =>
        isOwn(task.taskNumber)
          ? { ownership: Ownership.own, ...task, stage: handedStages.get(task.taskNumber) ?? null }
          : { ownership: Ownership.foreign, ...task },
    )
    .sort(byTaskNumber);
}

// Requirement: workshop/task-positions / Участок задачи в работе
// Requirement: workshop/task-positions / Задача ждёт человека
// Requirement: workshop/task-positions / Своя и чужая ждущая задача
// Requirement: workshop/task-positions / Когда в цехе есть задачи и работники
// Requirement: workshop/staff / Арбитр у задачи
// Requirement: workshop/worker-activities / Работник ждёт проверки или арбитра
/** Обстановка в цехе. `null`, если при таком состоянии фабрики ни задач, ни работников в нём нет. */
export function describeSituation(facts: WorkshopFacts): WorkshopSituation | null {
  const { factoryStatus, tasksInProgress, slotCount, pipeline, workLimit, awaitingTasks } = facts;
  if (!factoryStatus || !showsWork[factoryStatus]) return null;
  const placed = placeAtStations(tasksInProgress ?? [], pipeline);
  return {
    isWorkKnown: tasksInProgress !== null,
    ...placed,
    isAwaitingKnown: awaitingTasks !== null,
    awaitingTasks: describeWaiting(facts),
    resting:
      tasksInProgress &&
      countResting(workLimit, slotCount, countBusy(tasksInProgress, placed.tasksAtStations)),
  };
}
