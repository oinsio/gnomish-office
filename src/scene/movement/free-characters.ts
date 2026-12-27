import type { FloorPlan, Point } from "../plan/floor-plan.ts";
import type { ActorRole } from "../roles.ts";
import {
  addSteps,
  type Character,
  createNewcomer,
  keyOfSeat,
  PostKind,
  StepKind,
} from "./character.ts";
import { isWindingUp } from "./check-show/visit.ts";
import { type CrewHall, seatAt } from "./crew-hall.ts";
import { distanceBetween, lengthOf } from "./floor/floor-path.ts";
import { dressKittens } from "./kitten-coats.ts";
import { leastGap } from "./walking.ts";

/**
 * Порядок шагов одной перемены. Сначала все освобождают места, потом ставят кубы, потом к кубам
 * подходят их гномы, а за ними проверяющие. Поэтому два персонажа никогда не ждут друг друга.
 */
export const Phase = { clear: 0, bring: 1, come: 2, settle: 3 } as const;
const phases = Object.keys(Phase).length;

/** Одна перемена в цехе: новая расстановка или персонаж, который освободился. */
export type Change = {
  hall: CrewHall;
  /** Какая это перемена по счёту. */
  count: number;
  /** Персонажи, у которых больше нет дела. */
  free: Character[];
};

export function startChange(hall: CrewHall): Change {
  hall.changeCount += 1;
  return { hall, count: hall.changeCount, free: [] };
}

export const orderOf = ({ count }: Change, phase: number) => count * phases + phase;

/** Персонаж, который войдёт в дверь, с кубом или без. */
export function callNewcomer(change: Change, role: ActorRole, cube?: string): Character {
  const { characters, createId, plan, wardrobe } = change.hall;
  const character = createNewcomer(createId(), role, plan);
  characters.push(character);
  dressKittens(characters, wardrobe);
  const phase = cube === undefined ? Phase.clear : Phase.bring;
  addSteps(character, orderOf(change, phase), [{ kind: StepKind.enter, cube }]);
  return character;
}

type Sitting = { character: Character; seat: number };

/** Кто из этой роли отдыхает или идёт отдыхать и на каком месте. */
const findResting = ({ characters }: CrewHall, wanted: ActorRole): Sitting[] =>
  characters.flatMap((character) =>
    character.role === wanted && character.post?.kind === PostKind.rest
      ? [{ character, seat: character.post.seat }]
      : [],
  );

const isSeated = ({ steps }: Character) => steps.length === 0;

/** Стоит ли персонаж в дверях. Остановись он там, никто больше не вошёл бы. */
const isInDoorway = ({ position }: Character, { door }: FloorPlan) =>
  distanceBetween(position, door.entry) < leastGap;

/** Отменяет дорогу к месту отдыха: разворачивает того, кто уже идёт. */
function turnBack(character: Character) {
  const { steps } = character;
  // Последние два шага ведут к месту отдыха и сажают на него.
  const removed = steps.splice(-2);
  if (steps.length === 0 && removed.length > 0) character.walk = undefined;
}

/** Поднимает персонажа с места отдыха. */
function standUp(change: Change, { character, seat }: Sitting) {
  // Из дверей персонаж сперва доходит до места отдыха, а уже потом идёт по делу.
  const goesOnToSeat = character.isInside && isInDoorway(character, change.hall.plan);
  if (isSeated(character) || goesOnToSeat) {
    addSteps(character, orderOf(change, Phase.clear), [
      { kind: StepKind.rise, seat, keys: [keyOfSeat(character.role, seat)] },
    ]);
  } else {
    turnBack(character);
  }
  character.post = undefined;
}

const canStartNow = (character: Character, plan: FloorPlan) =>
  character.steps.length === 0 && !isInDoorway(character, plan);

// Requirement: scene/task-moves / Число гномов в зале
/** Зовёт к делу ближайшего свободного персонажа роли. Если свободных нет, входит новый. */
export function callFree(change: Change, role: ActorRole, target: Point): Character {
  const { hall, free } = change;
  const wayFrom = (start: Point) => lengthOf(start, hall.floor.findPath(start, target) ?? [target]);
  const idle = free
    .filter((character) => character.role === role && canStartNow(character, hall.plan))
    .map((character) => ({
      way: wayFrom(character.position),
      take: () => void free.splice(free.indexOf(character), 1),
      character,
    }));
  const resting = findResting(hall, role).map((sitting) => {
    const { character, seat } = sitting;
    const start = isSeated(character) ? seatAt(hall.plan, role, seat).approach : character.position;
    return { way: wayFrom(start), take: () => standUp(change, sitting), character };
  });
  const [nearest] = [...idle, ...resting].sort((first, second) => first.way - second.way);
  if (!nearest) return callNewcomer(change, role);
  nearest.take();
  return nearest.character;
}

export const goOut = ({ door }: FloorPlan) => ({ kind: StepKind.go, spot: door.exit });

/** Стоит ли персонаж ещё за дверью и без куба. */
function isStillOutside({ isInside, steps: [first, ...others] }: Character): boolean {
  if (isInside || others.length > 0 || first?.kind !== StepKind.enter) return false;
  return first.cube === undefined;
}

/** Отправляет персонажа за дверь. Если он ещё не вошёл, то уже и не войдёт. */
export function sendOut(change: Change, character: Character) {
  if (isStillOutside(character)) {
    const { hall } = change;
    hall.characters = hall.characters.filter((other) => other !== character);
    return;
  }
  // Гном, который вынес куб, уже стоит за дверью.
  const isOut = character.steps.at(-1)?.kind === StepKind.remove;
  addSteps(character, orderOf(change, Phase.settle), [
    ...(isOut ? [] : [goOut(change.hall.plan)]),
    { kind: StepKind.leave },
  ]);
}

function sendToSeat(change: Change, character: Character, seat: number) {
  const { role } = character;
  const keys = [keyOfSeat(role, seat)];
  addSteps(character, orderOf(change, Phase.settle), [
    { kind: StepKind.go, spot: seatAt(change.hall.plan, role, seat).approach, keys },
    { kind: StepKind.sit, seat, keys },
  ]);
  character.post = { kind: PostKind.rest, seat };
}

/** Сколько персонажей роли доигрывают показ у куба и скоро освободятся сами. */
const countWindingUp = ({ characters }: CrewHall, wanted: ActorRole) =>
  characters.filter(({ role, visit }) => role === wanted && visit && isWindingUp(visit)).length;

// Requirement: scene/task-moves / Число гномов в зале
/** Отправляет свободных отдыхать, пока отдыхающих меньше, чем положено. Остальные и лишние уходят. */
export function balanceResting(change: Change, role: ActorRole) {
  const { hall } = change;
  const free = change.free.filter((character) => character.role === role);
  const count = hall.staging.resting[role];
  const resting = findResting(hall, role);
  for (const extra of resting.slice(count)) {
    standUp(change, extra);
    sendOut(change, extra.character);
  }
  const taken = resting.slice(0, count).map(({ seat }) => seat);
  const freeSeats = hall.plan.restSeats[role]
    .map((_, seat) => seat)
    .filter((seat) => !taken.includes(seat))
    .slice(0, count - taken.length);
  for (const [index, character] of free.entries()) {
    const seat = freeSeats[index];
    if (seat === undefined) sendOut(change, character);
    else sendToSeat(change, character, seat);
  }
  // Кто доигрывает показ, скоро займёт место сам, и новичок вместо него не нужен.
  for (const seat of freeSeats.slice(free.length + countWindingUp(hall, role))) {
    sendToSeat(change, callNewcomer(change, role), seat);
  }
}
