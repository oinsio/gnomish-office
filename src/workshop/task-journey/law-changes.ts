import { Temporal } from "../../shared/clock.ts";
import type { RecordedAttempt } from "../task-record.ts";

/** Подход: когда фабрика взялась за задачу и по какому коммиту закона она при этом пошла. */
export type TaskRun = {
  startedAt: string;
  /** `null`, если коммит закона этого подхода узнать не удалось. */
  lawCommit: string | null;
};

export const LawMarkKind = { changed: "changed", unknown: "unknown" } as const;

/** Что стоит в пути перед первой попыткой подхода: смена закона или пометка о неизвестном законе. */
export type LawMark =
  { kind: typeof LawMarkKind.changed; commit: string } | { kind: typeof LawMarkKind.unknown };

const isNotLater = (moment: string, other: string) =>
  Temporal.Instant.compare(Temporal.Instant.from(moment), Temporal.Instant.from(other)) <= 0;

/** Номер последнего подхода, который начался не позже этого момента. Раньше всех идёт первый. */
const findRunAt = (moment: string, runs: readonly TaskRun[]) =>
  Math.max(
    0,
    runs.findLastIndex(({ startedAt }) => isNotLater(startedAt, moment)),
  );

/** Что стоит перед первой попыткой подхода с этим номером. У первого подхода ничего. */
function markRun(place: number, runs: readonly TaskRun[]): LawMark | null {
  const [before, run] = [runs[place - 1], runs[place]];
  if (!before || !run) return null;
  if (run.lawCommit === null) return { kind: LawMarkKind.unknown };
  return run.lawCommit === before.lawCommit
    ? null
    : { kind: LawMarkKind.changed, commit: run.lawCommit };
}

// Requirement: workshop/task-journey / Подходы в пути задачи
/**
 * Что стоит перед каждой попыткой, по порядку записи попыток. Попытка без времени начала относится
 * к подходу предыдущей попытки. Подход без попыток в пути не виден.
 */
export function markLawChanges(
  attempts: readonly RecordedAttempt[],
  runs: readonly TaskRun[],
): (LawMark | null)[] {
  const begun = new Set<number>();
  let current = 0;
  return attempts.map(({ startedAt }) => {
    if (startedAt !== null) current = findRunAt(startedAt, runs);
    if (begun.has(current)) return null;
    begun.add(current);
    return markRun(current, runs);
  });
}
