import { Action } from "../../roles.ts";
import { Gesture, type ShowRound, type VisitorRole } from "./show-rounds.ts";

/** Короче этого показ не бывает, даже если всё кончилось раньше. */
const leastSeconds = 10;

/** Чем персонаж занят у куба и сколько секунд показывает исход. */
const manners: Record<VisitorRole, { action: Action; gestureSeconds: number }> = {
  kitten: { action: Action.check, gestureSeconds: 1.6 },
  judge: { action: Action.check, gestureSeconds: 1.6 },
  arbiter: { action: Action.choose, gestureSeconds: 3 },
};

/** Короткий показ: все проверки одного проверяющего в одной попытке или один выбор арбитра. */
export type CheckShow = {
  role: VisitorRole;
  /** Последние сведения о том, что показать. */
  round: ShowRound;
  /** Сколько исходов уже показано или было известно до показа. */
  coveredCount: number;
  /** Сколько секунд персонаж проверял или выбирал всего и после последнего одобрения. */
  shownSeconds: number;
  sinceGestureSeconds: number;
  gesture: { action: Gesture; secondsLeft: number } | undefined;
  /** Сколько секунд назад всё это по данным кончилось. */
  lagSeconds: number;
};

export const createShow = (
  role: VisitorRole,
  round: ShowRound,
  coveredCount: number,
): CheckShow => ({
  role,
  round,
  coveredCount,
  shownSeconds: 0,
  sinceGestureSeconds: 0,
  gesture: undefined,
  lagSeconds: 0,
});

// Requirement: scene/checkers / Показ исхода
/** Исход последней проверки. Его показывают, когда всё кончилось и показ длился достаточно. */
function findLastOutcome({ round, coveredCount, shownSeconds }: CheckShow) {
  const isShown = coveredCount >= round.outcomes.length;
  return isShown || shownSeconds < leastSeconds ? undefined : round.outcomes.at(-1);
}

// Requirement: scene/checkers / Одобрение посреди пачки
/** Одобрение всех новых успехов разом, если персонаж проверял без перерыва достаточно долго. */
function findApproval({ round, coveredCount, sinceGestureSeconds }: CheckShow) {
  const hasPassed = round.outcomes.slice(coveredCount).includes(Gesture.approve);
  return hasPassed && sinceGestureSeconds >= leastSeconds ? Gesture.approve : undefined;
}

const findGesture = (show: CheckShow) =>
  show.round.isOver ? findLastOutcome(show) : findApproval(show);

/** Всё ли показано. Кто не дождался ни одной проверки, тому показывать нечего. */
export function isPlayed(show: CheckShow): boolean {
  const { round, gesture, shownSeconds } = show;
  if (gesture || !round.isOver) return false;
  return !round.isBegun || (shownSeconds >= leastSeconds && !findLastOutcome(show));
}

/** Что персонаж показывает сейчас. */
export function actionOfShow(show: CheckShow): Action {
  if (show.gesture) return show.gesture.action;
  return show.round.isBegun ? manners[show.role].action : Action.stand;
}

/** Начинает показывать исход, если пора. */
function startGesture(show: CheckShow) {
  const action = findGesture(show);
  if (!action) return;
  show.gesture = { action, secondsLeft: manners[show.role].gestureSeconds };
  show.coveredCount = show.round.outcomes.length;
}

// Requirement: scene/checkers / Показ проверок пачкой
/** Показ идёт ещё столько секунд. */
export function play(show: CheckShow, seconds: number) {
  if (show.gesture) {
    show.gesture.secondsLeft -= seconds;
    if (show.gesture.secondsLeft > 0) return;
    show.gesture = undefined;
    show.sinceGestureSeconds = 0;
  } else if (show.round.isBegun) {
    show.shownSeconds += seconds;
    show.sinceGestureSeconds += seconds;
  }
  startGesture(show);
}
