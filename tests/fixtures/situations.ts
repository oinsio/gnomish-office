import type { Pipeline } from "../../src/workshop/pipeline.ts";
import type { WaitingTask, WorkshopSituation } from "../../src/workshop/workshop-situation.ts";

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

/** Задача в работе на участке с этим порядковым номером, считая с нуля. */
export const atStation = (taskNumber: string, stationIndex: number) => ({
  taskNumber,
  stage: `stage-${stationIndex + 1}`,
  stationIndex,
});

export const ownWaiting = (
  taskNumber: string,
  stopReason: WaitingTask["stopReason"] = "escalation",
): WaitingTask => ({ ownership: "own", taskNumber, stopReason, stage: "stage-1" });

export const foreignWaiting = (
  taskNumber: string,
  stopReason: WaitingTask["stopReason"] = "infra",
): WaitingTask => ({ ownership: "foreign", taskNumber, stopReason });

/** Цех, в котором обо всём известно, но никого нет. */
export const situationWith = (changed: Partial<WorkshopSituation> = {}): WorkshopSituation => ({
  isWorkKnown: true,
  tasksAtStations: [],
  offPipelineTasks: [],
  isAwaitingKnown: true,
  awaitingTasks: [],
  restingWorkers: 0,
  ...changed,
});
