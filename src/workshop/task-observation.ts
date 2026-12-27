import type { Temporal } from "../shared/clock.ts";
import type { ValueOf } from "../shared/named-values.ts";
import type { CheckKeeper } from "./pipeline.ts";

/** Чем кончилась проверка. */
export const CheckOutcome = {
  passed: "passed",
  failed: "failed",
  cannotVerify: "cannotVerify",
  unknown: "unknown",
} as const;
export type CheckOutcome = ValueOf<typeof CheckOutcome>;

/** Чем кончилось обращение к арбитру. */
export const ConsultVerdict = {
  decided: "decided",
  cannotDecide: "cannotDecide",
  cannotConsult: "cannotConsult",
} as const;
export type ConsultVerdict = ValueOf<typeof ConsultVerdict>;

export const Happening = {
  /** Гном начал попытку или продолжил её. */
  attemptStarted: "attemptStarted",
  /** Гном закончил круг работы. Сдал ли он работу или задал вопрос, запись не говорит. */
  workRoundFinished: "workRoundFinished",
  questionAsked: "questionAsked",
  arbiterConsulted: "arbiterConsulted",
  checkStarted: "checkStarted",
  checkFinished: "checkFinished",
} as const;

/** Законченная проверка, какой её назвала фабрика. */
export type ObservedCheck = {
  kind: typeof Happening.checkFinished;
  /** `null`, если запись не говорит, кто выполнял проверку. */
  keeper: CheckKeeper | null;
  /** Порядковый номер проверки в настройках этапа, считая с нуля. `null`, если он не назван. */
  checkIndex: number | null;
  outcome: CheckOutcome;
  isAdvisory: boolean;
};

type Fact =
  | { kind: typeof Happening.attemptStarted }
  | { kind: typeof Happening.workRoundFinished }
  | { kind: typeof Happening.questionAsked }
  | { kind: typeof Happening.arbiterConsulted; verdict: ConsultVerdict }
  | { kind: typeof Happening.checkStarted; keeper: CheckKeeper | null }
  | ObservedCheck;

/** К какой работе относится наблюдение. */
type WorkAddress = { taskNumber: string; stage: string; attempt: number };

/** Наблюдение, момент которого известен точно. */
export type TimedObservation = WorkAddress & Fact & { at: Temporal.Instant };
/** Наблюдение, время которого записано без пояса. `null`, если время не прочитано. */
export type ZonelessObservation = WorkAddress & Fact & { localTime: Temporal.PlainDateTime | null };

/** Один установленный факт о работе над задачей. */
export type TaskObservation = TimedObservation | ZonelessObservation;

export const isTimed = (observation: TaskObservation): observation is TimedObservation =>
  "at" in observation;
