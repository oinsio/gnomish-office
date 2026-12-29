/** Документ задачи, как его записывает фабрика. */
export const writtenTask = (taskId: string, changed: Record<string, unknown> = {}) => ({
  version: 1,
  taskId,
  title: "Задача",
  body: "",
  createdAt: "2026-12-26T07:00:00Z",
  baseCommit: "0".repeat(40),
  decisions: [],
  outcome: null,
  lastEscalation: null,
  trackerWritePending: false,
  ...changed,
});

export type WrittenCheck = {
  ref: string;
  verdict: string;
  findings: { message: string; location: string | null; details: string | null }[];
  reason: string | null;
  details: string | null;
};

/** Проверка в попытке. Если тест не сказал другого, она прошла. */
export const writtenCheck = (ref: string, changed: Partial<WrittenCheck> = {}) => ({
  ref,
  verdict: "pass",
  findings: [],
  durationMillis: 1200,
  reason: null,
  details: null,
  runUrl: null,
  severity: null,
  denials: [],
  ...changed,
});

export type WrittenAttempt = {
  stage?: string;
  round: unknown;
  result: string;
  startedAt: string | null;
  checks: WrittenCheck[];
};

/** Попытка в документе состояния. */
export const writtenAttempt = (
  taskId: string,
  stage: string,
  round: unknown,
  changed: Partial<WrittenAttempt> = {},
) => ({
  taskId,
  stage,
  roundToken: null,
  round,
  result: "passed",
  startedAt: "2026-12-26T07:35:37Z",
  checks: [] as WrittenCheck[],
  denials: [],
  usage: [],
  stop: null,
  ...changed,
});

/** Документ состояния, как его записывает фабрика. */
export const writtenState = (
  attempts: readonly unknown[],
  changed: Record<string, unknown> = {},
) => ({
  version: 1,
  position: { type: "atStage", stage: "implement" },
  attemptsUsed: attempts.length,
  attempts,
  totals: {},
  executorVersions: null,
  ...changed,
});
