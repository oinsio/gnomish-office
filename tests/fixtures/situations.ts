import { buildFloorPlan, type FloorPlan } from "../../src/scene/plan/floor-plan.ts";
import type { Pipeline } from "../../src/workshop/pipeline.ts";
import { countCheckersStaff, type Resting } from "../../src/workshop/staff.ts";
import type { StageWork } from "../../src/workshop/stage-progress.ts";
import type {
  TaskAtStation,
  WaitingTask,
  WorkshopSituation,
} from "../../src/workshop/workshop-situation.ts";

/** Конвейер из этапов с этими названиями. */
export const pipelineOf = (names: string[]): Pipeline => ({
  stages: names.map((name) => ({
    name,
    executor: { kind: "agent" },
    checks: [],
    hasArbiter: false,
    hasCheckpoint: false,
  })),
});

/** Этапы `stage-1`, `stage-2` и так далее. */
export const manyStages = (count: number) =>
  pipelineOf(Array.from({ length: count }, (_, index) => `stage-${index + 1}`));

/** Работа над задачей, о проверках которой ничего не известно, кроме названного. */
export const workWith = (changed: Partial<StageWork> = {}): StageWork => ({
  attempt: 0,
  progress: "working",
  checkers: [],
  lastOutcome: null,
  finishedChecks: [],
  verdicts: [],
  ...changed,
});

/** Задача в работе на участке с этим порядковым номером, считая с нуля. */
export const atStation = (
  taskNumber: string,
  stationIndex: number,
  work: Partial<StageWork> = {},
): TaskAtStation => ({
  taskId: `github:anna/bakery#${taskNumber}`,
  taskNumber,
  stage: `stage-${stationIndex + 1}`,
  attempt: 0,
  stationIndex,
  work: workWith(work),
});

export const ownWaiting = (
  taskNumber: string,
  stopReason: WaitingTask["stopReason"] = "escalation",
): WaitingTask => ({
  ownership: "own",
  taskId: `github:anna/bakery#${taskNumber}`,
  taskNumber,
  stopReason,
  stage: "stage-1",
});

export const foreignWaiting = (
  taskNumber: string,
  stopReason: WaitingTask["stopReason"] = "infra",
): WaitingTask => ({
  ownership: "foreign",
  taskId: `github:anna/bakery#${taskNumber}`,
  taskNumber,
  stopReason,
});

/** Цех, в котором обо всём известно, но никого нет. */
export const situationWith = (changed: Partial<WorkshopSituation> = {}): WorkshopSituation => ({
  isWorkKnown: true,
  tasksAtStations: [],
  offPipelineTasks: [],
  isAwaitingKnown: true,
  awaitingTasks: [],
  resting: restingWorkers(0),
  ...changed,
});

/** План цеха со штатом, который положен при этом пределе. */
export const planFor = (pipeline: Pipeline, workLimit: number): FloorPlan =>
  buildFloorPlan(pipeline, workLimit, countCheckersStaff(workLimit));

export const planWith = (stageCount: number, workLimit: number) =>
  planFor(manyStages(stageCount), workLimit);

/** Отдыхают только эти персонажи. */
export const restingOnly = (changed: Partial<Resting>): Resting => ({
  worker: 0,
  kitten: 0,
  judge: 0,
  arbiter: 0,
  ...changed,
});

/** Отдыхают только работники. */
export const restingWorkers = (worker: number) => restingOnly({ worker });
