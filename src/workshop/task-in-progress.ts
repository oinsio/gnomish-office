import type { Pipeline } from "./pipeline.ts";
import { describeStageWork, type StageWork } from "./stage-progress.ts";
import type { TaskObservation } from "./task-observation.ts";

/** Задача, которую фабрика ведёт сейчас. */
export type TaskInProgress = {
  /** Идентификатор задачи в трекере, как его называет фабрика. */
  taskId: string;
  taskNumber: string;
  /** Название этапа, на котором фабрика её ведёт. */
  stage: string;
  /** Номер попытки на этом этапе, считая с нуля. */
  attempt: number;
};

/** Задача в работе и всё, что известно о работе над ней. */
export type FollowedTask = TaskInProgress & {
  /** `null`, если конвейер неизвестен или этапа задачи в нём нет. */
  work: StageWork | null;
};

/** Дополняет задачу тем, что следует из наблюдений о ней. Без конвейера о проверках не судить. */
export function followTask(
  task: TaskInProgress,
  pipeline: Pipeline | undefined,
  observations: readonly TaskObservation[],
): FollowedTask {
  const stage = pipeline?.stages.find(({ name }) => name === task.stage);
  return { ...task, work: stage ? describeStageWork(task, stage, observations) : null };
}
