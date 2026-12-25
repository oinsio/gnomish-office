import { type FactoryExecutable, Knowledge } from "../contract.ts";
import { type PipelineKnowledge, PipelineTrouble } from "../pipeline-contract.ts";

/** Вместо ответа пришла причина отказа. */
export const isTrouble = (result: unknown): result is PipelineTrouble =>
  typeof result === "object" && result !== null && "reason" in result;

export const nothingKnown: PipelineKnowledge = { state: Knowledge.notYet };

/** Почему у фабрики не из чего читать конвейер. */
function findCloneTrouble({ clones }: FactoryExecutable): PipelineTrouble {
  const reason = clones.length === 0 ? PipelineTrouble.noClones : PipelineTrouble.cloneNotChosen;
  return { reason };
}

/** Что известно о конвейере фабрики, если известно это о клонах. */
export function knowPipelineOf(
  executable: FactoryExecutable,
  clones: ReadonlyMap<string, PipelineKnowledge>,
): PipelineKnowledge {
  const { clone } = executable;
  if (clone === null) return { state: Knowledge.unknown, trouble: findCloneTrouble(executable) };
  return clones.get(clone) ?? nothingKnown;
}

// Requirement: observation/pipeline-reading / Повтор после отказа
/** Конвейер уже прочитан из этого коммита. Неизвестный конвейер читают заново и при прежнем коммите. */
export const isReadFrom = (knowledge: PipelineKnowledge, commit: string) =>
  knowledge.state === Knowledge.known && knowledge.commit === commit;
