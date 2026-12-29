import type { Pipeline } from "../../workshop/pipeline.ts";
import { labelStation } from "../workshop/station-label.ts";

/** Этап с номером по порядку: `2. implement`. У этапа, которого нет в конвейере, номера нет. */
export function nameStage(stage: string, { stages }: Pipeline): string {
  const index = stages.findIndex(({ name }) => name === stage);
  return index === -1 ? stage : labelStation(stage, index);
}
