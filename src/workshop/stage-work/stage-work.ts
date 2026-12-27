import type { ValueOf } from "../../shared/named-values.ts";
import type { CheckKeeper, Stage } from "../pipeline.ts";
import {
  CheckOutcome,
  type ConsultVerdict,
  Happening,
  type ObservedCheck,
  type TaskObservation,
} from "../task-observation.ts";
import { type Checker, findCheckers } from "./checkers-at-task.ts";
import { joinTimeline } from "./one-timeline.ts";

/** Что сейчас происходит с задачей в работе на её этапе. */
export const StageProgress = {
  working: "working",
  verifying: "verifying",
  deciding: "deciding",
} as const;
export type StageProgress = ValueOf<typeof StageProgress>;

/** Законченная проверка. `keeper` пуст, если исполнитель неизвестен. */
export type FinishedCheck = {
  attempt: number;
  keeper: CheckKeeper | null;
  outcome: CheckOutcome;
};

/** Всё, что известно о работе над задачей на её этапе. */
export type StageWork = {
  attempt: number;
  progress: StageProgress;
  /** Кто нужен у куба. Вне проверок никого. */
  checkers: readonly Checker[];
  /** Исход последней проверки этой попытки. `null`, если он неизвестен или проверок ещё не было. */
  lastOutcome: Exclude<CheckOutcome, typeof CheckOutcome.unknown> | null;
  /**
   * Проверки этапа по порядку вместе с прошлыми попытками. Новая попытка начинается сразу после
   * неудачной проверки, и без прошлых попыток об этой неудаче никто бы не узнал.
   */
  finishedChecks: readonly FinishedCheck[];
  /** Итоги арбитра на этом этапе по порядку. */
  verdicts: readonly ConsultVerdict[];
};

/** Проверка, исполнитель которой найден по записи или по номеру в настройках этапа. */
type KnownCheck = ObservedCheck & { attempt: number };

function nameKeeper(check: KnownCheck, { checks }: Stage): KnownCheck {
  const { keeper, checkIndex } = check;
  if (keeper || checkIndex === null) return check;
  return { ...check, keeper: checks[checkIndex]?.keeper ?? null };
}

const describeFinished = ({ attempt, keeper, outcome }: KnownCheck): FinishedCheck => ({
  attempt,
  keeper,
  outcome,
});

/** Пока гном не начал или не продолжил попытку снова, все его проверки составляют одну пачку. */
type Course = {
  progress: StageProgress;
  /** Гном задал вопрос, а запись о конце этого круга ещё впереди. */
  hasAsked: boolean;
  finished: KnownCheck[];
  running: Set<CheckKeeper>;
};

const startCourse = (progress: StageProgress): Course => ({
  progress,
  hasAsked: false,
  finished: [],
  running: new Set(),
});

const isSubmitted = (course: Course, stage: Stage) =>
  !course.hasAsked && stage.checks.length > 0 && !stage.hasArbiter;

const startCheck = (course: Course, keeper: CheckKeeper | null): Course => ({
  ...course,
  progress: StageProgress.verifying,
  running: keeper ? course.running.union(new Set([keeper])) : course.running,
});

const finishCheck = (course: Course, check: KnownCheck): Course => ({
  ...course,
  progress: StageProgress.verifying,
  running: check.keeper ? course.running.difference(new Set([check.keeper])) : course.running,
  finished: [...course.finished, check],
});

// Requirement: workshop/stage-progress / Начало проверок
// Requirement: workshop/stage-progress / Возврат к работе
// Requirement: workshop/stage-progress / Арбитр выбирает
/** Каким стал ход этапа после этого наблюдения. Это таблица «Ход этапа» из `domain.md`. */
function follow(course: Course, observation: TaskObservation, stage: Stage): Course {
  switch (observation.kind) {
    case Happening.attemptStarted:
      return startCourse(StageProgress.working);
    case Happening.workRoundFinished: {
      const progress = isSubmitted(course, stage) ? StageProgress.verifying : course.progress;
      return { ...course, progress, hasAsked: false };
    }
    case Happening.questionAsked:
      return stage.hasArbiter ? startCourse(StageProgress.deciding) : { ...course, hasAsked: true };
    case Happening.arbiterConsulted:
      return course.progress === StageProgress.deciding
        ? startCourse(StageProgress.working)
        : course;
    case Happening.checkStarted:
      return startCheck(course, observation.keeper);
    case Happening.checkFinished:
      return finishCheck(course, nameKeeper(observation, stage));
  }
}

/** После ответа человека фабрика считает попытки заново, и прежние к задаче уже не относятся. */
function sinceLastVisit(timeline: readonly TaskObservation[]): readonly TaskObservation[] {
  const start = timeline.findLastIndex(({ kind, attempt }, index) => {
    const before = timeline[index - 1];
    return kind === Happening.attemptStarted && before !== undefined && before.attempt > attempt;
  });
  return timeline.slice(Math.max(start, 0));
}

const knownOutcome = (outcome: CheckOutcome | undefined) =>
  outcome === undefined || outcome === CheckOutcome.unknown ? null : outcome;

// Requirement: workshop/stage-progress / Ход этапа задачи в работе
// Requirement: workshop/stage-progress / Попытка, к которой относится ход
// Requirement: workshop/stage-progress / Исход проверки
// Requirement: workshop/stage-progress / Кто выполняет проверку
/** Складывает наблюдения об одной задаче в ход её этапа. */
export function describeStageWork(
  task: { stage: string; attempt: number },
  stage: Stage,
  observations: readonly TaskObservation[],
): StageWork {
  const timeline = sinceLastVisit(
    joinTimeline(observations).filter(({ stage: observed }) => observed === task.stage),
  );
  const attempt = Math.max(task.attempt, ...timeline.map((observation) => observation.attempt));
  const { progress, finished, running } = timeline
    .filter((observation) => observation.attempt === attempt)
    .reduce(
      (course, observation) => follow(course, observation, stage),
      startCourse(StageProgress.working),
    );
  const isVerifying = progress === StageProgress.verifying;
  return {
    attempt,
    progress,
    checkers: isVerifying ? findCheckers(stage.checks, { finished, running }) : [],
    lastOutcome: knownOutcome(finished.at(-1)?.outcome),
    finishedChecks: timeline
      .filter((observation) => observation.kind === Happening.checkFinished)
      .map((check) => describeFinished(nameKeeper(check, stage))),
    verdicts: timeline
      .filter((observation) => observation.kind === Happening.arbiterConsulted)
      .map(({ verdict }) => verdict),
  };
}
