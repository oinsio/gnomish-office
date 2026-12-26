import type { FloorPlan, Point } from "../plan/floor-plan.ts";
import type { Action } from "../roles.ts";
import { arrangeLooseCubes, type CrewHall, placeAtOnce, type ShownCube } from "./crew-hall.ts";
import { giveErrands } from "./errands.ts";
import { createFloor } from "./floor/floor-path.ts";
import { type Gnome, PostKind } from "./gnome.ts";
import { PlaceKind, type Staging } from "./staging.ts";
import { live } from "./step-queue.ts";
import { findMoves } from "./task-moves.ts";

export type { ShownCube } from "./crew-hall.ts";
export type ShownGnome = {
  /** По порядку появления в цехе. */
  id: number;
  position: Point;
  turn: number;
  action: Action;
  /** Номер задачи, куб которой он несёт. */
  cube: string | undefined;
};

/** За большее время гномы уходят слишком далеко, поэтому длинный кадр считается по частям. */
const longestStepSeconds = 0.034;

const actionsAt: Record<PlaceKind, Action> = {
  [PlaceKind.bench]: "workAtBench",
  [PlaceKind.floor]: "workOnFloor",
  [PlaceKind.waiting]: "waitAtCube",
  [PlaceKind.pile]: "waitAtCube",
};

function actionOf({ walk, cube, steps, post }: Gnome): Action {
  if (walk?.isMoving) return cube === undefined ? "walk" : "carryCube";
  if (steps.length > 0 || !post) return "stand";
  return post.kind === PostKind.rest ? "restSitting" : actionsAt[post.place.kind];
}

const showGnome = (gnome: Gnome): ShownGnome => ({
  id: gnome.id,
  position: gnome.position,
  turn: gnome.turn,
  action: actionOf(gnome),
  cube: gnome.cube,
});

/**
 * Об одном ли и том же известно в двух расстановках. Если о задачах только что узнали или перестали
 * знать, с самими задачами ничего не случилось, и носить кубы незачем.
 */
const isKnownAlike = (first: Staging, second: Staging) =>
  first.isPeopled === second.isPeopled && first.isAwaitingKnown === second.isAwaitingKnown;

export type Crew = ReturnType<typeof createCrew>;

/** Гномы и кубы в зале. Время им даёт тот, кто их показывает. */
export function createCrew() {
  let hall: CrewHall | undefined;
  let time = 0;
  let changes = 0;
  let lastId = 0;
  const createId = () => ++lastId;

  function openHall(staging: Staging, plan: FloorPlan) {
    const floor = createFloor(plan);
    hall = { plan, floor, staging, gnomes: [], cubes: new Map(), createId };
    placeAtOnce(hall);
  }

  function change(known: CrewHall, staging: Staging) {
    const moves = findMoves(known.staging, staging);
    known.staging = staging;
    changes += 1;
    giveErrands(known, changes, moves);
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
    }
  }

  return {
    show,
    /** Ставит всех на места без ходьбы. */
    placeAtOnce: () => hall && placeAtOnce(hall),
    advance,
    /** Есть ли у цеха гномы, включая тех, кто ещё не вошёл в дверь. */
    isPeopled: () => (hall?.gnomes.length ?? 0) > 0,
    gnomes: (): ShownGnome[] =>
      hall?.gnomes.filter(({ isInside }) => isInside).map(showGnome) ?? [],
    cubes: (): ShownCube[] => [...(hall?.cubes.values() ?? [])],
  };
}
