import { Temporal } from "../../shared/clock.ts";
import type { HandedTask } from "../../workshop/handed-task.ts";

/** Чем кончилась работа фабрики над задачей. */
export type TaskOutcome = {
  taskNumber: string;
  finishedAt: Temporal.Instant;
  /** `null`, если фабрика не передала задачу человеку, а закончила её иначе. */
  handed: HandedTask | null;
};

const isEarlier = (first: TaskOutcome, second: TaskOutcome) =>
  Temporal.Instant.compare(first.finishedAt, second.finishedAt) < 0;

// Requirement: observation/handed-tasks / Переданные задачи по журналу
/** Помнит последний исход каждой задачи и знает, какие из них фабрика передала человеку. */
export function createHandedTasks() {
  const lastOutcomes = new Map<string, TaskOutcome>();

  function accept(outcome: TaskOutcome) {
    const known = lastOutcomes.get(outcome.taskNumber);
    if (!known || !isEarlier(outcome, known)) lastOutcomes.set(outcome.taskNumber, outcome);
  }

  const list = (): HandedTask[] => [...lastOutcomes.values()].flatMap(({ handed }) => handed ?? []);

  return { accept, list };
}
