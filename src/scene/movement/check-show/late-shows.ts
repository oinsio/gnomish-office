import { type Character, StepKind } from "../character.ts";
import type { CrewHall } from "../crew-hall.ts";
import { catchUp } from "../step-queue.ts";
import { isTooLate } from "./visit.ts";
import { releaseVisitors } from "./visiting.ts";

/** Считает, на сколько показы отстали от данных. */
function countLag({ characters }: CrewHall, seconds: number) {
  for (const show of characters.flatMap(({ visit }) => visit?.shows ?? [])) {
    if (show.round.isOver) show.lagSeconds += seconds;
  }
}

/** Делает все шаги персонажа сразу. Того, кто ещё нужен у куба, оставляет за показом. */
function hurry(hall: CrewHall, character: Character) {
  const isNeeded = character.visit !== undefined && character.visit.shows.length > 0;
  const steps = isNeeded
    ? character.steps.slice(
        0,
        character.steps.findIndex(({ kind }) => kind === StepKind.show),
      )
    : character.steps;
  const last = steps.at(-1);
  if (last) catchUp(hall, character, last);
}

// Requirement: scene/checkers / Сцена доигрывает показ
/** Прекращает показы у куба этой задачи и ставит всех, кто был ими занят, на места. */
function stopShows(hall: CrewHall, taskNumber: string) {
  const visitors = hall.characters.filter(({ visit }) => visit?.taskNumber === taskNumber);
  for (const { visit } of visitors) {
    if (visit) visit.shows = visit.shows.filter(({ round }) => !round.isOver);
  }
  const carriers = hall.characters.filter(({ steps }) =>
    steps.some((step) => step.kind === StepKind.take && step.taskNumber === taskNumber),
  );
  for (const character of [...visitors, ...carriers]) hurry(hall, character);
  releaseVisitors(hall);
  for (const visitor of visitors.filter(({ visit }) => !visit)) hurry(hall, visitor);
}

/** Если показ у куба отстал слишком сильно, все сразу оказываются на местах. */
function catchUpLateShows(hall: CrewHall) {
  const late = hall.characters.flatMap(({ visit }) =>
    visit && isTooLate(visit) ? [visit.taskNumber] : [],
  );
  for (const taskNumber of new Set(late)) stopShows(hall, taskNumber);
}

/** Отпускает всех, кто закончил у кубов, и следит, чтобы показы не отставали. */
export function followShows(hall: CrewHall, seconds: number) {
  countLag(hall, seconds);
  catchUpLateShows(hall);
  releaseVisitors(hall);
}
