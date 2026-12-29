import type { ValueOf } from "../shared/named-values.ts";
import type { CheckOutcome, ConsultVerdict } from "./task-observation.ts";

/** Выбор, который фабрика записала к задаче. `null` значит, что сведение не записано. */
export type Decision = {
  text: string;
  author: string | null;
  stage: string | null;
  madeAt: string | null;
  /** Вопрос, на который отвечает решение. */
  question: string | null;
};

/** Почему задача остановлена. */
export const StopKind = {
  decisionNeeded: "decisionNeeded",
  attemptsExhausted: "attemptsExhausted",
  budgetExhausted: "budgetExhausted",
  cannotVerify: "cannotVerify",
  cannotExecute: "cannotExecute",
  pipelineMismatch: "pipelineMismatch",
  awaitingApproval: "awaitingApproval",
  aborted: "aborted",
  /** Такого вида приложение не знает и называет его словом фабрики. */
  unknown: "unknown",
} as const;

/** Чем кончилось обращение к арбитру. Причина есть, только если арбитр не выбрал. */
export type Consult = { verdict: ConsultVerdict; reason: string | null };

/** Исполнитель этапа, версия которого сменилась, пока задача была в работе. */
export type ExecutorVersion = { executor: string; recorded: string; current: string };

/** Что фабрика записала о том, почему задача ждёт человека. */
export type StopReport =
  | {
      kind: typeof StopKind.decisionNeeded;
      question: string;
      options: string[];
      consults: Consult[];
    }
  | { kind: typeof StopKind.attemptsExhausted; limit: number }
  | { kind: typeof StopKind.budgetExhausted; bound: string }
  | { kind: typeof StopKind.cannotVerify; check: string; reason: string; details: string | null }
  | { kind: typeof StopKind.cannotExecute; cause: string }
  | {
      kind: typeof StopKind.pipelineMismatch;
      /** Этап, которого больше нет в конвейере. */
      staleStage: string | null;
      executorVersion: ExecutorVersion | null;
    }
  | { kind: typeof StopKind.awaitingApproval; stage: string }
  | { kind: typeof StopKind.aborted; round: string | null; cause: string }
  | { kind: typeof StopKind.unknown; word: string };

/** Чем кончилась работа над задачей. */
export const WorkOutcome = { completed: "completed", stopped: "stopped" } as const;
export type RecordedOutcome =
  { kind: typeof WorkOutcome.completed } | { kind: typeof WorkOutcome.stopped; report: StopReport };

/** Что записано о задаче целиком. */
export type TaskRecord = {
  taskId: string;
  title: string;
  body: string;
  decisions: Decision[];
  /** `null`, пока фабрика работает над задачей. */
  outcome: RecordedOutcome | null;
};

/** Итоги попытки, которые знает приложение. Незнакомый передаётся словом фабрики. */
export const AttemptResult = {
  passed: "passed",
  qualityFailure: "qualityFailure",
  cannotVerify: "cannotVerify",
  decisionNeeded: "decisionNeeded",
  budgetExhausted: "budgetExhausted",
} as const;
export type AttemptResult = ValueOf<typeof AttemptResult>;

/** Что проверка записала о работе гнома. */
type Finding = { text: string; place: string | null; details: string | null };

export type RecordedCheck = {
  /** Как проверку называет фабрика. */
  name: string;
  outcome: CheckOutcome;
  /** Исход словом фабрики. */
  outcomeWord: string;
  reason: string | null;
  details: string | null;
  findings: Finding[];
};

/** Попытка вместе с её проверками по порядку. */
export type RecordedAttempt = {
  stage: string;
  /** Номер попытки на этапе, считая с нуля. */
  attempt: number;
  /** Одно из значений `AttemptResult` или незнакомое слово фабрики. */
  result: string;
  startedAt: string | null;
  checks: RecordedCheck[];
};
