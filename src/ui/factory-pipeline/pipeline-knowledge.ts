import { type Factory, isSameFactory, Knowledge } from "../../observation/contract.ts";
import type { PipelineKnowledge, Pipelines } from "../../observation/pipeline-contract.ts";

/** Что известно о конвейере фабрики. Пока приложение о нём ничего не прислало, он ещё читается. */
export const findPipelineKnowledge = (
  pipelines: Pipelines | undefined,
  factory: Factory,
): PipelineKnowledge =>
  pipelines?.factories.find((known) => isSameFactory(known.factory, factory))?.knowledge ?? {
    state: Knowledge.notYet,
  };
