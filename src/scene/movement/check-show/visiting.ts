import type { FloorPlan } from "../../plan/floor-plan.ts";
import { actorRoles } from "../../roles.ts";
import { addSteps, type Character, keyOfTask, keyOfVisitSpot, StepKind } from "../character.ts";
import { type CrewHall, createAt } from "../crew-hall.ts";
import {
  balanceResting,
  type Change,
  callFree,
  orderOf,
  Phase,
  startChange,
} from "../free-characters.ts";
import { visitSpots } from "../hall-spots.ts";
import { isSamePlace, type StagedCube, type Staging } from "../staging.ts";
import { type CheckShow, createShow } from "./check-show.ts";
import { roundsOf, type ShowRound, type VisitorRole, visitorRoles } from "./show-rounds.ts";
import {
  addShows,
  findNewShows,
  hasNothingToShow,
  isAtSameCube,
  updateShows,
  type Visit,
} from "./visit.ts";

type Visitor = Character & { visit: Visit };
const isVisitor = (character: Character): character is Visitor => character.visit !== undefined;
const visitorsIn = ({ characters }: CrewHall) => characters.filter(isVisitor);

/** Дорога к кубу. На верстак котёнок запрыгивает. */
function comeSteps(visit: Visit, plan: FloorPlan) {
  const { floor, benchTop } = visitSpots(visit, plan);
  const keys = [keyOfVisitSpot(visit.role, visit.place)];
  const awaited = [keyOfTask(visit.taskNumber)];
  return {
    go: { kind: StepKind.go, spot: floor, keys },
    // Куб могут ещё нести, а показывать без него нечего.
    show: [
      ...(benchTop ? [{ kind: StepKind.jump, spot: benchTop, isUp: true, keys, awaited }] : []),
      { kind: StepKind.show, keys, awaited },
    ],
    jumpDown: benchTop ? [{ kind: StepKind.jump, spot: floor, isUp: false, keys }] : [],
  };
}

// Requirement: scene/checkers / Проверяющие идут к кубу
// Requirement: scene/checkers / Арбитр у куба
function startVisit(change: Change, visit: Visit) {
  const { plan } = change.hall;
  const { go, show, jumpDown } = comeSteps(visit, plan);
  const character = callFree(change, visit.role, go.spot);
  character.visit = visit;
  addSteps(character, orderOf(change, Phase.settle), [go, ...show, ...jumpDown]);
}

const hasShowAhead = ({ steps }: Character) => steps.some(({ kind }) => kind === StepKind.show);

/** Персонаж уже показал всё и спрыгивает, а у этого куба снова есть что показать. */
function repeatShow(change: Change, visitor: Visitor) {
  if (hasShowAhead(visitor)) return;
  const { show, jumpDown } = comeSteps(visitor.visit, change.hall.plan);
  addSteps(visitor, orderOf(change, Phase.settle), [...show, ...jumpDown]);
}

/** Что было известно о круге раньше. Если о задаче не знали ничего, прошлые проверки не новость. */
function findKnownRounds(
  { taskNumber, place }: StagedCube,
  { cubes, works }: Staging,
  { role, rounds }: { role: VisitorRole; rounds: readonly ShowRound[] },
): ShowRound[] {
  const before = cubes.find((cube) => cube.taskNumber === taskNumber);
  if (!before) return [];
  const work = works[taskNumber];
  if (!work) return rounds.map((round) => ({ ...round, isOver: true }));
  return isSamePlace(before.place, place) ? roundsOf(work, role) : [];
}

/** Новые сведения о кубе: продолжает показ, который у него идёт, или зовёт персонажа. */
function followCube(change: Change, cube: StagedCube, previous: Staging) {
  const { staging } = change.hall;
  const work = staging.works[cube.taskNumber];
  if (!work) return;
  for (const role of visitorRoles) {
    const rounds = roundsOf(work, role);
    const shows = findNewShows(role, rounds, findKnownRounds(cube, previous, { role, rounds }));
    if (shows.length === 0) continue;
    const visitor = visitorsIn(change.hall).find(
      (character) =>
        character.role === role && isAtSameCube(character.visit, cube.taskNumber, cube.place),
    );
    if (visitor) {
      addShows(visitor.visit, shows);
      repeatShow(change, visitor);
    } else {
      startVisit(change, {
        role,
        taskNumber: cube.taskNumber,
        place: cube.place,
        shows,
        isStarted: false,
      });
    }
  }
}

/** Может ли персонаж уйти сразу. С верстака и из прыжка сначала нужно попасть на пол. */
const isFreeToLeave = (visitor: Character) =>
  !visitor.isOnBench && visitor.jumpSeconds === undefined && hasShowAhead(visitor);

/** Показывать больше нечего, и персонаж разворачивается по дороге к кубу. */
function cancelVisit(change: Change, visitor: Character) {
  const [first] = visitor.steps;
  visitor.steps = first?.kind === StepKind.enter || first?.kind === StepKind.rise ? [first] : [];
  visitor.walk = undefined;
  visitor.visit = undefined;
  change.free.push(visitor);
}

/** Передаёт новые сведения тем, кто уже у кубов. Если куб по данным уже не здесь, всё кончилось. */
export function updateVisits(change: Change) {
  const { staging } = change.hall;
  for (const visitor of visitorsIn(change.hall)) {
    const { visit } = visitor;
    const cube = staging.cubes.find(({ taskNumber, place }) =>
      isAtSameCube(visit, taskNumber, place),
    );
    const work = cube && staging.works[cube.taskNumber];
    updateShows(visit, work ? roundsOf(work, visit.role) : []);
    if (hasNothingToShow(visit) && isFreeToLeave(visitor)) cancelVisit(change, visitor);
  }
}

/** Зовёт проверяющих и арбитров туда, где они теперь нужны. */
export function startVisits(change: Change, previous: Staging) {
  for (const cube of change.hall.staging.cubes) followCube(change, cube, previous);
}

// Requirement: scene/checkers / Проверяющие уходят от куба
/** Отпускает тех, кто всё показал. */
export function releaseVisitors(hall: CrewHall) {
  const done = visitorsIn(hall).filter(({ steps }) => steps.length === 0);
  if (done.length === 0) return;
  const change = startChange(hall);
  for (const visitor of done) {
    Object.assign(visitor, { visit: undefined });
    change.free.push(visitor);
  }
  for (const role of actorRoles) balanceResting(change, role);
}

// Requirement: scene/checkers / Проверяющие на местах при входе
/** Проверяющие и арбитры, которые по данным стоят у кубов. Всё, что кончилось раньше, не показано. */
export function placeVisitors(hall: CrewHall): Character[] {
  const { staging, plan } = hall;
  const change = startChange(hall);
  const placeOne = ({ taskNumber, place }: StagedCube, role: VisitorRole): Character[] => {
    const work = staging.works[taskNumber];
    const shows: CheckShow[] = (work ? roundsOf(work, role) : [])
      .filter(({ isOver }) => !isOver)
      .map((round) => createShow(role, round, round.outcomes.length));
    if (shows.length === 0) return [];
    const visit = { role, taskNumber, place, shows, isStarted: true };
    const { floor, benchTop } = visitSpots(visit, plan);
    const { show, jumpDown } = comeSteps(visit, plan);
    const visitor = createAt(hall, role, benchTop ?? floor);
    visitor.visit = visit;
    visitor.isOnBench = benchTop !== undefined;
    addSteps(visitor, orderOf(change, Phase.settle), [...show.slice(-1), ...jumpDown]);
    return [visitor];
  };
  return staging.cubes.flatMap((cube) => visitorRoles.flatMap((role) => placeOne(cube, role)));
}
