import { StageProgress } from "../../workshop/stage-progress.ts";
import type { FloorPlan, Point, RestFurniture } from "../plan/floor-plan.ts";
import type { Action, ActorRole, Appearance } from "../roles.ts";
import { type Character, PostKind, StepKind } from "./character.ts";
import { actionOfShow } from "./check-show/check-show.ts";
import { followShows } from "./check-show/late-shows.ts";
import { placeVisitors } from "./check-show/visiting.ts";
import {
  arrangeLooseCubes,
  type CrewHall,
  type CrewLooks,
  placeCubes,
  placeGnomes,
  placeResting,
  type ShownCube,
  seatAt,
} from "./crew-hall.ts";
import { dressCharacters } from "./dressing.ts";
import { giveErrands } from "./errands.ts";
import { createFloor } from "./floor/floor-path.ts";
import { PlaceKind, type Staging } from "./staging.ts";
import { jumpLength, live } from "./step-queue.ts";
import { findMoves } from "./task-moves.ts";

export type { ShownCube } from "./crew-hall.ts";
export type ShownCharacter = {
  /** По порядку появления в цехе. */
  id: number;
  role: ActorRole;
  /** Код окраса котёнка. */
  coat: string | undefined;
  /** Облик гнома. */
  appearance: Appearance | undefined;
  position: Point;
  turn: number;
  action: Action;
  /** Номер задачи, куб которой он несёт. */
  cube: string | undefined;
  /** На каком предмете он стоит и какая доля высоты уже набрана. На полу его нет. */
  support: Support | undefined;
};
type Support = { role: "workbench" | RestFurniture; share: number };

/** За большее время гномы уходят слишком далеко, поэтому длинный кадр считается по частям. */
const longestStepSeconds = 0.034;

const actionsAt: Record<PlaceKind, Action> = {
  [PlaceKind.bench]: "workAtBench",
  [PlaceKind.floor]: "workOnFloor",
  [PlaceKind.waiting]: "waitAtCube",
  [PlaceKind.pile]: "waitAtCube",
};

const restActions: Record<ActorRole, Action> = {
  worker: "restSitting",
  judge: "restSitting",
  arbiter: "restSitting",
  kitten: "sleep",
};

// Requirement: scene/workers / Гном у задачи в работе
/** Что делает персонаж, у которого не осталось шагов. */
function actionAtPost({ post, role }: Character, { works }: Staging): Action {
  if (!post) return "stand";
  if (post.kind === PostKind.rest) return restActions[role];
  const progress = works[post.taskNumber]?.progress ?? StageProgress.working;
  return progress === StageProgress.working ? actionsAt[post.place.kind] : "stand";
}

function actionOf(character: Character, staging: Staging): Action {
  const { walk, cube, steps, visit, jumpSeconds } = character;
  if (walk?.isMoving) return cube === undefined ? "walk" : "carryCube";
  if (jumpSeconds !== undefined) return "jump";
  const [step] = steps;
  if (!step) return actionAtPost(character, staging);
  const [current] = visit?.shows ?? [];
  const isShowing = step.kind === StepKind.show && visit?.isStarted && current;
  return isShowing ? actionOfShow(current) : "stand";
}

/** На чём персонаж: на верстаке, на мебели для отдыха или на полу. */
function supportOf(character: Character, plan: FloorPlan): Support | undefined {
  const { role, post, steps, isOnBench, jumpSeconds } = character;
  if (jumpSeconds !== undefined) {
    const passed = jumpSeconds / jumpLength;
    return { role: "workbench", share: isOnBench ? 1 - passed : passed };
  }
  if (isOnBench) return { role: "workbench", share: 1 };
  const isResting = post?.kind === PostKind.rest && steps.length === 0;
  return isResting ? { role: seatAt(plan, role, post.seat).on, share: 1 } : undefined;
}

const showCharacter = (character: Character, { staging, plan }: CrewHall): ShownCharacter => ({
  id: character.id,
  role: character.role,
  coat: character.coat,
  appearance: character.appearance,
  position: character.position,
  turn: character.turn,
  action: actionOf(character, staging),
  cube: character.cube,
  support: supportOf(character, plan),
});

const showAll = (hall: CrewHall) =>
  hall.characters
    .filter(({ isInside }) => isInside)
    .map((character) => showCharacter(character, hall));

/**
 * Об одном ли и том же известно в двух расстановках. Если о задачах только что узнали или перестали
 * знать, с самими задачами ничего не случилось, и носить кубы незачем.
 */
const isKnownAlike = (first: Staging, second: Staging) =>
  first.isPeopled === second.isPeopled && first.isAwaitingKnown === second.isAwaitingKnown;

// Requirement: scene/workers / Все на местах при входе
/** Ставит все кубы и всех персонажей туда, где им положено, без ходьбы. С виду они остаются прежними. */
function placeAll(hall: CrewHall, previous = hall.characters) {
  placeCubes(hall);
  hall.characters = [...placeGnomes(hall), ...placeVisitors(hall), ...placeResting(hall)];
  dressCharacters(hall.characters, hall.looks, previous);
}

export type Crew = ReturnType<typeof createCrew>;

/** Гномы и кубы в зале. Время им даёт тот, кто их показывает. */
export function createCrew(looks: CrewLooks) {
  let hall: CrewHall | undefined;
  let time = 0;
  let lastId = 0;
  const createId = () => ++lastId;

  function openHall(staging: Staging, plan: FloorPlan) {
    const floor = createFloor(plan);
    const previous = hall?.characters ?? [];
    hall = {
      plan,
      floor,
      staging,
      characters: [],
      cubes: new Map(),
      createId,
      looks,
      changeCount: 0,
    };
    placeAll(hall, previous);
  }

  function change(known: CrewHall, staging: Staging) {
    const previous = known.staging;
    known.staging = staging;
    giveErrands(known, findMoves(previous, staging), previous);
    arrangeLooseCubes(known);
  }

  /** Показывает новую расстановку. `null` значит, что в цехе никого и ничего нет. */
  function show(staging: Staging | null, plan: FloorPlan) {
    if (!staging) {
      hall = undefined;
    } else if (hall?.plan !== plan || !isKnownAlike(hall.staging, staging)) {
      openHall(staging, plan);
    } else {
      change(hall, staging);
    }
  }

  /** Ведёт гномов это время. */
  function advance(seconds: number) {
    const parts = Math.ceil(seconds / longestStepSeconds);
    for (let part = 0; hall && part < parts; part += 1) {
      time += seconds / parts;
      live(hall, seconds / parts, time);
      followShows(hall, seconds / parts);
    }
  }

  return {
    show,
    /** Ставит всех на места без ходьбы. */
    placeAtOnce: () => hall && placeAll(hall),
    advance,
    /** Есть ли у цеха гномы, включая тех, кто ещё не вошёл в дверь. */
    isPeopled: () => (hall?.characters.length ?? 0) > 0,
    characters: (): ShownCharacter[] => (hall ? showAll(hall) : []),
    cubes: (): ShownCube[] => [...(hall?.cubes.values() ?? [])],
  };
}
