import type { ValueOf } from "../../shared/named-values.ts";
import { type Check, CheckKeeper } from "../pipeline.ts";
import { CheckOutcome } from "../task-observation.ts";

/** Чем занят проверяющий у куба. */
export const CheckerActivity = { checking: "checking", waiting: "waiting" } as const;
export type CheckerActivity = ValueOf<typeof CheckerActivity>;

export type Checker = { keeper: CheckKeeper; activity: CheckerActivity };

/** Проверки одной пачки: что закончилось и чьи проверки идут сейчас. */
export type CheckRound = {
  finished: readonly {
    keeper: CheckKeeper | null;
    /** Порядковый номер в настройках этапа. `null`, если запись его не назвала. */
    checkIndex: number | null;
    outcome: CheckOutcome;
    isAdvisory: boolean;
  }[];
  running: ReadonlySet<CheckKeeper>;
};

const stopsTask = ({ outcome, isAdvisory }: CheckRound["finished"][number]) =>
  !isAdvisory && (outcome === CheckOutcome.failed || outcome === CheckOutcome.cannotVerify);

/**
 * Остались ли у роли незаконченные проверки. Фабрика выполняет их по порядку, поэтому вместе с
 * законченной проверкой закончились и все прежние этой роли, даже если записей о них нет.
 */
function hasMoreChecks(
  checks: readonly Check[],
  finished: CheckRound["finished"],
  keeper: CheckKeeper,
): boolean {
  const ofKeeper = finished.filter((check) => check.keeper === keeper);
  const lastIndex = Math.max(...ofKeeper.map(({ checkIndex }) => checkIndex ?? -1));
  const numbers = checks.flatMap((check, index) => (check.keeper === keeper ? [index] : []));
  const doneByNumber = numbers.filter((index) => index <= lastIndex).length;
  return numbers.length > Math.max(ofKeeper.length, doneByNumber);
}

// Requirement: workshop/staff / Проверяющие у задачи
// Requirement: workshop/staff / Кто проверяет сейчас
/** Кто сейчас нужен у куба: сначала котёнок, потом судья. */
export function findCheckers(
  checks: readonly Check[],
  { finished, running }: CheckRound,
): Checker[] {
  if (finished.some(stopsTask)) return [];
  return [CheckKeeper.kitten, CheckKeeper.judge]
    .filter((keeper) => hasMoreChecks(checks, finished, keeper))
    .map((keeper) => ({
      keeper,
      activity: running.has(keeper) ? CheckerActivity.checking : CheckerActivity.waiting,
    }));
}
