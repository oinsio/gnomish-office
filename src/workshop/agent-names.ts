import { ExecutorKind, type Pipeline, type StageExecutor } from "./pipeline.ts";

const nameOf = (executor: StageExecutor | null | undefined): string[] =>
  executor?.kind === ExecutorKind.agent && executor.name !== null ? [executor.name] : [];

/** Имена агентов, которые конвейер называет у работников, судей и арбитров, по возрастанию. */
export function listAgentNames({ stages }: Pipeline): string[] {
  const names = stages.flatMap(({ executor, checks, arbiter }) => [
    ...nameOf(executor),
    ...checks.flatMap(({ judgement }) => nameOf(judgement?.executor)),
    ...nameOf(arbiter?.executor),
  ]);
  return [...new Set(names)].sort();
}
