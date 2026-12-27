import { type CubeSpot, isSamePlace } from "../staging.ts";
import { type CheckShow, createShow, isPlayed } from "./check-show.ts";
import { isNews, type ShowRound, type VisitorRole } from "./show-rounds.ts";

/** Зачем котёнок, судья или арбитр пришёл к кубу и что ему осталось там показать. */
export type Visit = {
  role: VisitorRole;
  taskNumber: string;
  place: CubeSpot;
  /** Показы по порядку. Первый идёт сейчас или начнётся, когда персонаж дойдёт. */
  shows: CheckShow[];
  /** Персонаж у куба, и куб на месте. До этого он ждёт. */
  isStarted: boolean;
};

/** Если показ отстал от данных сильнее, все сразу оказываются на местах. */
const longestLagSeconds = 90;

export const isAtSameCube = (visit: Visit, taskNumber: string, place: CubeSpot) =>
  visit.taskNumber === taskNumber && isSamePlace(visit.place, place);

/** По данным персонаж у этого куба уже не нужен. */
export const isWindingUp = ({ shows }: Visit) => shows.every(({ round }) => round.isOver);

export const hasNothingToShow = ({ shows }: Visit) => shows.every(isPlayed);

export const isTooLate = ({ shows }: Visit) =>
  shows.some(({ lagSeconds }) => lagSeconds > longestLagSeconds);

/** Показы, которые добавляют новые сведения к прежним. */
export const findNewShows = (
  role: VisitorRole,
  rounds: readonly ShowRound[],
  known: readonly ShowRound[],
): CheckShow[] =>
  rounds.flatMap((round) => {
    const before = known.find(({ number }) => number === round.number);
    return isNews(round, before) ? [createShow(role, round, before?.outcomes.length ?? 0)] : [];
  });

/** Передаёт идущим показам новые сведения. О круге, которого в них нет, известно, что он кончился. */
export function updateShows({ shows }: Visit, rounds: readonly ShowRound[]) {
  for (const show of shows) {
    const { number } = show.round;
    show.round = rounds.find((round) => round.number === number) ?? { ...show.round, isOver: true };
  }
}

/** Дописывает показы, которых в посещении ещё нет. */
export function addShows({ shows }: Visit, added: readonly CheckShow[]) {
  const known = new Set(shows.map(({ round }) => round.number));
  shows.push(...added.filter(({ round }) => !known.has(round.number)));
}
