import type { Spot } from "../plan/floor-plan.ts";
import { type Character, type Step, StepKind, standAt } from "./character.ts";
import { isPlayed, play } from "./check-show/check-show.ts";
import type { Visit } from "./check-show/visit.ts";
import { arrangeLooseCubes, type CrewHall, liftCube, putCube, seatAt } from "./crew-hall.ts";
import { distanceBetween, pointBetween } from "./floor/floor-path.ts";
import { leastGap, moveWalkers, startWalk } from "./walking.ts";

/** Прыжок длится столько секунд. */
export const jumpLength = 0.6;
/** Если гному осталось больше переходов, он оказывается на месте сразу. */
const mostTrips = 2;

/** Чужой шаг, который нужно сделать раньше этого, потому что он о том же кубе или месте. */
function findEarlier(
  characters: readonly Character[],
  character: Character,
  { order, keys, awaited }: Step,
) {
  const wanted = [...keys, ...awaited];
  const isEarlier = (step: Step) =>
    step.order < order && step.keys.some((key) => wanted.includes(key));
  for (const other of characters) {
    const step = other === character ? undefined : other.steps.find(isEarlier);
    if (step) return { other, step };
  }
  return undefined;
}

const isDoorBusy = (characters: readonly Character[], character: Character) =>
  characters.some(
    (other) => other.isInside && distanceBetween(other.position, character.position) < leastGap,
  );

/** Ждёт ли гном, пока другие уйдут или сделают своё дело. */
function mustWait(characters: readonly Character[], character: Character, step: Step): boolean {
  if (findEarlier(characters, character, step)) return true;
  if (step.kind !== StepKind.enter) return false;
  // Гном входит, только когда ему есть куда идти, иначе он загородил бы дверь.
  const [, next] = character.steps;
  return (
    isDoorBusy(characters, character) ||
    (next !== undefined && mustWait(characters, character, next))
  );
}

/** Делает первый шаг очереди до конца. Если это переход, гном сразу стоит на месте. */
function perform(hall: CrewHall, character: Character, step: Step) {
  character.steps.shift();
  switch (step.kind) {
    case StepKind.enter:
      character.isInside = true;
      character.cube = step.cube;
      if (step.cube !== undefined) liftCube(hall, step.cube);
      break;
    case StepKind.rise:
      standAt(character, seatAt(hall.plan, character.role, step.seat).approach);
      break;
    case StepKind.go:
      character.walk = undefined;
      standAt(character, step.spot);
      break;
    case StepKind.take:
      character.cube = step.taskNumber;
      liftCube(hall, step.taskNumber);
      break;
    case StepKind.put:
    case StepKind.appear:
      character.cube = undefined;
      putCube(hall, step.taskNumber, step.place);
      break;
    case StepKind.remove:
      character.cube = undefined;
      hall.cubes.delete(step.taskNumber);
      break;
    case StepKind.sit:
      standAt(character, seatAt(hall.plan, character.role, step.seat).seat);
      break;
    case StepKind.jump:
      character.jumpSeconds = undefined;
      character.isOnBench = step.isUp;
      standAt(character, step.spot);
      break;
    case StepKind.show:
      if (character.visit) character.visit.shows = [];
      break;
    case StepKind.leave:
      hall.characters = hall.characters.filter((other) => other !== character);
      break;
  }
}

/** Прыжок и показ длятся, поэтому их ведёт время. */
const isLasting = ({ kind }: Step) => kind === StepKind.jump || kind === StepKind.show;

/** Делает подряд все шаги, для которых не нужно идти, ждать или показывать, и отправляет в путь. */
function work(hall: CrewHall, character: Character, time: number) {
  let [step] = character.steps;
  while (
    step &&
    !character.walk &&
    !isLasting(step) &&
    !mustWait(hall.characters, character, step)
  ) {
    if (step.kind === StepKind.go && distanceBetween(character.position, step.spot) > 0) {
      startWalk(character, step.spot, hall.floor, time);
    } else {
      perform(hall, character, step);
    }
    [step] = character.steps;
  }
}

// Requirement: scene/walking / Сцена догоняет данные
/** Делает все шаги гнома до этого включительно, а вместе с ними чужие шаги, которых они ждут. */
export function catchUp(hall: CrewHall, character: Character, last: Step) {
  const count = character.steps.indexOf(last) + 1;
  for (const step of character.steps.slice(0, count)) {
    let earlier = findEarlier(hall.characters, character, step);
    while (earlier) {
      catchUp(hall, earlier.other, earlier.step);
      earlier = findEarlier(hall.characters, character, step);
    }
    perform(hall, character, step);
  }
}

const isLate = ({ steps }: Character) =>
  steps.filter(({ kind }) => kind === StepKind.go).length > mostTrips;

/** Ведёт прыжок к этому месту. */
function jump(character: Character, { spot }: { spot: Spot }, seconds: number) {
  const passed = character.jumpSeconds ?? 0;
  const left = jumpLength - passed;
  character.position = pointBetween(character.position, spot, Math.min(1, seconds / left));
  character.jumpSeconds = seconds < left ? passed + seconds : jumpLength;
}

/** Ведёт показы у куба по порядку. Показанные убирает. */
function showNext(visit: Visit, seconds: number) {
  const { shows } = visit;
  const [current] = shows;
  visit.isStarted = true;
  if (current && !isPlayed(current)) play(current, seconds);
  while (shows[0] && isPlayed(shows[0])) shows.shift();
}

/** Закончился ли прыжок или показ, который идёт первым в очереди. */
const isDone = ({ jumpSeconds, visit }: Character, { kind }: Step) =>
  kind === StepKind.jump ? jumpSeconds === jumpLength : !visit?.shows.length;

/** Ведёт прыжок или показ персонажа это время. */
function spendTime(hall: CrewHall, character: Character, seconds: number) {
  const [step] = character.steps;
  if (!step || !isLasting(step) || character.walk) return;
  if (mustWait(hall.characters, character, step)) return;
  if (step.kind === StepKind.jump) jump(character, step, seconds);
  else if (character.visit) showNext(character.visit, seconds);
  if (!isDone(character, step)) return;
  perform(hall, character, step);
  // Следующий прыжок или показ начинается в тот же миг.
  spendTime(hall, character, 0);
}

/** Проживает в зале это время. `time` говорит, который теперь миг. */
export function live(hall: CrewHall, seconds: number, time: number) {
  for (const character of hall.characters.filter(isLate)) {
    const last = character.steps.at(-1);
    if (last) catchUp(hall, character, last);
  }
  for (const character of hall.characters) work(hall, character, time);
  moveWalkers(
    hall.characters.filter(({ isInside }) => isInside),
    seconds,
  );
  for (const character of hall.characters) work(hall, character, time);
  for (const character of hall.characters) spendTime(hall, character, seconds);
  arrangeLooseCubes(hall);
}
