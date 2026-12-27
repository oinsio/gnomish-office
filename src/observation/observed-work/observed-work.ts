import { Temporal } from "../../shared/clock.ts";
import { isTimed, type TaskObservation } from "../../workshop/task-observation.ts";

type Followed = {
  observations: TaskObservation[];
  /** Снимок, в котором задачи впервые не оказалось. `null`, если такого ещё не было. */
  missingSince: string | null;
};

/** Помнит, что случилось с задачами одной фабрики, пока она их ведёт. */
export function createObservedWork() {
  const tasks = new Map<string, Followed>();

  function accept(observation: TaskObservation) {
    const { taskNumber } = observation;
    const observations = tasks.get(taskNumber)?.observations ?? [];
    observations.push(observation);
    tasks.set(taskNumber, { observations, missingSince: null });
  }

  /** Фабрика закончила работу над задачей. Если возьмёт её снова, попытки пойдут с начала. */
  function endWork(taskNumber: string, finishedAt: Temporal.Instant) {
    const followed = tasks.get(taskNumber);
    if (!followed) return;
    followed.observations = followed.observations.filter(
      (observation) =>
        !isTimed(observation) || Temporal.Instant.compare(observation.at, finishedAt) > 0,
    );
  }

  /**
   * Забывает задачи, которых фабрика не ведёт. Снимок мог быть записан раньше, чем фабрика взяла
   * задачу, поэтому забывает только по второму снимку подряд.
   */
  function forgetMissing(inWork: ReadonlySet<string>, snapshot: string) {
    for (const [taskNumber, followed] of tasks) {
      const { missingSince } = followed;
      const isMissing = !inWork.has(taskNumber);
      followed.missingSince = isMissing ? (missingSince ?? snapshot) : null;
      if (isMissing && missingSince && missingSince !== snapshot) tasks.delete(taskNumber);
    }
  }

  const of = (taskNumber: string): readonly TaskObservation[] =>
    tasks.get(taskNumber)?.observations ?? [];

  return { accept, endWork, forgetMissing, of };
}
export type ObservedWork = ReturnType<typeof createObservedWork>;
