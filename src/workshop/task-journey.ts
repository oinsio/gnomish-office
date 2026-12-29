import type { CheckKeeper, Pipeline } from "./pipeline.ts";
import {
  type RecordedAttempt,
  type RecordedCheck,
  type RecordedOutcome,
  type StopReport,
  WorkOutcome,
} from "./task-record.ts";

/** Проверка, названная так же, как в зале. */
type JourneyCheck = Omit<RecordedCheck, "name"> & {
  label: string;
  /** `null`, если конвейер не говорит, кто ведёт проверку. */
  keeper: CheckKeeper | null;
};
export type JourneyAttempt = Omit<RecordedAttempt, "stage" | "checks"> & { checks: JourneyCheck[] };

/** Попытки задачи на одном этапе, которые шли подряд. */
export type StageVisit = { stage: string; attempts: JourneyAttempt[] };

/** Всё, что известно о прохождении задачи. */
export type TaskJourney = {
  visits: StageVisit[];
  /** Почему задача ждёт человека. Отчёта нет, если она не ждёт или фабрика его не записала. */
  stopReport: StopReport | undefined;
};

export type JourneySources = {
  /** Разные попытки в том порядке, в каком их записывала фабрика. */
  attempts: readonly RecordedAttempt[];
  pipeline: Pipeline;
  isAwaitingHuman: boolean;
  /** `undefined`, если документы неизвестны. */
  outcome: RecordedOutcome | null | undefined;
};

const attemptKey = ({ stage, attempt, startedAt }: RecordedAttempt) =>
  JSON.stringify([stage, attempt, startedAt]);

// Requirement: workshop/task-journey / Попытка входит в путь один раз
/** Разные попытки из всех записей состояния. Попытка стоит там, где её записали впервые. */
export function collectAttempts(
  records: readonly (readonly RecordedAttempt[])[],
): RecordedAttempt[] {
  const latest = new Map(records.flat().map((attempt) => [attemptKey(attempt), attempt]));
  return [...latest.values()];
}

// Requirement: workshop/task-journey / Название проверки в пути
function nameChecks({ stage, checks }: RecordedAttempt, { stages }: Pipeline): JourneyCheck[] {
  const described = stages.find(({ name }) => name === stage)?.checks;
  return checks.map(({ name, ...check }, index) => ({
    ...check,
    label: described?.[index]?.label ?? name,
    keeper: described?.[index]?.keeper ?? null,
  }));
}

// Requirement: workshop/task-journey / Заходы на этапы
function divideIntoVisits(attempts: readonly RecordedAttempt[], pipeline: Pipeline): StageVisit[] {
  const visits: StageVisit[] = [];
  for (const recorded of attempts) {
    const { stage, ...attempt } = recorded;
    const last = visits.at(-1);
    const named = { ...attempt, checks: nameChecks(recorded, pipeline) };
    if (last?.stage === stage) last.attempts.push(named);
    else visits.push({ stage, attempts: [named] });
  }
  for (const visit of visits)
    visit.attempts.sort((first, second) => first.attempt - second.attempt);
  return visits;
}

// Requirement: workshop/task-journey / Отчёт об остановке только у ждущей задачи
// Requirement: workshop/task-journey / Виды остановки
/** Складывает путь задачи из того, что о ней записано. */
export function composeJourney(sources: JourneySources): TaskJourney {
  const { attempts, pipeline, isAwaitingHuman, outcome } = sources;
  const isStopped = isAwaitingHuman && outcome?.kind === WorkOutcome.stopped;
  return {
    visits: divideIntoVisits(attempts, pipeline),
    stopReport: isStopped ? outcome.report : undefined,
  };
}
