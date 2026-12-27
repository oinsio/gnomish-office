import type { ValueOf } from "../../../shared/named-values.ts";
import { Role } from "../../../workshop/staff.ts";
import {
  CheckerActivity,
  type FinishedCheck,
  StageProgress,
  type StageWork,
} from "../../../workshop/stage-progress.ts";
import { CheckOutcome, ConsultVerdict } from "../../../workshop/task-observation.ts";
import { Action, type ActorRole } from "../../roles.ts";

/** Персонажи, которые приходят к кубу и уходят от него. */
export type VisitorRole = Exclude<ActorRole, "worker">;
export const visitorRoles = ["kitten", "judge", "arbiter"] as const satisfies VisitorRole[];

/** Как показать исход. Неизвестный исход не показывают. */
export const Gesture = { approve: Action.approve, refuse: Action.refuse } as const;
export type Gesture = ValueOf<typeof Gesture>;
type Outcome = Gesture | undefined;

/** То, что по данным нужно показать одним коротким показом. */
export type ShowRound = {
  /** Номер попытки, а у арбитра порядковый номер вопроса. */
  number: number;
  outcomes: readonly Outcome[];
  /** Дошло ли дело до первой проверки. Пока не дошло, персонаж просто ждёт у куба. */
  isBegun: boolean;
  /** По данным персонаж у этого куба больше не нужен. */
  isOver: boolean;
};

const outcomeOfCheck: Record<CheckOutcome, Outcome> = {
  [CheckOutcome.passed]: Gesture.approve,
  [CheckOutcome.failed]: Gesture.refuse,
  [CheckOutcome.cannotVerify]: Gesture.refuse,
  [CheckOutcome.unknown]: undefined,
};
const outcomeOfConsult: Record<ConsultVerdict, Gesture> = {
  [ConsultVerdict.decided]: Gesture.approve,
  [ConsultVerdict.cannotDecide]: Gesture.refuse,
  [ConsultVerdict.cannotConsult]: Gesture.refuse,
};

/** Все проверки одного проверяющего в одной попытке. */
function roundsOfChecker(work: StageWork, role: "kitten" | "judge"): ShowRound[] {
  const present = work.checkers.find(({ keeper }) => keeper === role);
  const checks = work.finishedChecks.filter(({ keeper }) => keeper === role);
  const byAttempt = Map.groupBy(checks, ({ attempt }: FinishedCheck) => attempt);
  if (present && !byAttempt.has(work.attempt)) byAttempt.set(work.attempt, []);
  return [...byAttempt].map(([number, ofAttempt]) => ({
    number,
    outcomes: ofAttempt.map(({ outcome }) => outcomeOfCheck[outcome]),
    isBegun: ofAttempt.length > 0 || present?.activity === CheckerActivity.checking,
    isOver: !present || number !== work.attempt,
  }));
}

/** Каждый вопрос арбитру показан отдельно. */
function roundsOfArbiter({ verdicts, progress }: StageWork): ShowRound[] {
  const decided = verdicts.map((verdict, number) => ({
    number,
    outcomes: [outcomeOfConsult[verdict]],
    isBegun: true,
    isOver: true,
  }));
  if (progress !== StageProgress.deciding) return decided;
  return [...decided, { number: verdicts.length, outcomes: [], isBegun: true, isOver: false }];
}

/** Что по данным персонаж этой роли показывает и уже показал бы у куба. */
export const roundsOf = (work: StageWork, role: VisitorRole): ShowRound[] =>
  role === Role.arbiter ? roundsOfArbiter(work) : roundsOfChecker(work, role);

/** Прежние сведения об этом круге, если они есть, говорят, что показывать уже нечего. */
export function isNews(round: ShowRound, known: ShowRound | undefined): boolean {
  if (!known) return true;
  return (known.isOver && !round.isOver) || round.outcomes.length > known.outcomes.length;
}
