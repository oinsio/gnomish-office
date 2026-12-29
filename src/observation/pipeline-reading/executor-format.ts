import { z } from "zod";
import { ExecutorKind, type StageExecutor } from "../../workshop/pipeline.ts";

const ExecutorWord = { agent: "agent-cli", api: "api", command: "command", program: "program" };

/** Слово или путь из файла. Всё остальное, в том числе пустая строка, считается не названным. */
export const wordSchema = z.string().min(1).nullable().catch(null).default(null);

export const executorSchema = z.object({
  type: z.string(),
  name: z.string().nullish(),
  agent: wordSchema,
  model: wordSchema,
});
export type WrittenExecutor = z.infer<typeof executorSchema>;

/** Блок исполнителя у оценки и выбора. С ошибкой в нём конвейер всё равно читается. */
export const innerExecutorSchema = executorSchema.nullable().catch(null).default(null);

/** Записи блока исполнителя, которые приложение поняло. Остальные становятся настройками закона. */
export function understoodInExecutor({ type, agent, model }: WrittenExecutor): string[] {
  switch (type) {
    case ExecutorWord.agent:
    case ExecutorWord.api:
      return ["type", ...(agent ? ["agent"] : []), ...(model ? ["model"] : [])];
    case ExecutorWord.program:
      return ["type", "name"];
    default:
      return ["type"];
  }
}

// Requirement: workshop/pipeline / Исполнитель этапа
// Requirement: observation/pipeline-reading / Имя агента и модель исполнителя
/** Исполнитель работы, оценки или выбора. У программы без имени его нет. */
export function translateExecutor(written: WrittenExecutor): StageExecutor | undefined {
  const { type, name, agent, model } = written;
  switch (type) {
    case ExecutorWord.agent:
    case ExecutorWord.api:
      return { kind: ExecutorKind.agent, name: agent, model };
    case ExecutorWord.command:
      return { kind: ExecutorKind.command };
    case ExecutorWord.program:
      return name ? { kind: ExecutorKind.program, name } : undefined;
    default:
      return { kind: ExecutorKind.unknown, word: type };
  }
}
