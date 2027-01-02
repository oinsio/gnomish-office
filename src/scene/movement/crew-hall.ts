import type { FloorPlan, RestSeat, Spot } from "../plan/floor-plan.ts";
import { type ActorRole, type AppearanceChoices, actorRoles, type SignRole } from "../roles.ts";
import { type Character, createNewcomer, keysOfCube, PostKind, standAt } from "./character.ts";
import type { Floor } from "./floor/floor-path.ts";
import { spotBeside } from "./hall-spots.ts";
import type { CoatChoice } from "./kitten-coats.ts";
import { type CubeSpot, isSamePlace, type StagedCube, type Staging } from "./staging.ts";

/** Куб в зале. Пока его несут, места у него нет. */
export type ShownCube = {
  taskNumber: string;
  place: CubeSpot | undefined;
  sign: SignRole | undefined;
};

/** Из чего выбирать вид персонажам, которые появляются в зале. */
export type CrewLooks = CoatChoice & {
  /** Облики гномов. Их не выбирают, если у каждой роли одна модель. */
  appearances?: AppearanceChoices | undefined;
};

/** Зал с персонажами и кубами. Расстановка говорит, где всё должно оказаться. */
export type CrewHall = {
  plan: FloorPlan;
  floor: Floor;
  staging: Staging;
  characters: Character[];
  cubes: Map<string, ShownCube>;
  /** Номер для следующего персонажа. */
  createId: () => number;
  looks: CrewLooks;
  /** Сколько перемен уже случилось в зале. */
  changeCount: number;
};

/** Место отдыха этой роли с этим номером. */
export function seatAt({ restSeats }: FloorPlan, role: ActorRole, index: number): RestSeat {
  const seat = restSeats[role][index];
  if (!seat) throw new Error(`В плане нет места отдыха ${index} роли ${role}`);
  return seat;
}

/** Ставит все кубы туда, где им положено. */
export function placeCubes(hall: CrewHall) {
  hall.cubes = new Map(
    hall.staging.cubes.map(({ taskNumber, place, sign }) => [
      taskNumber,
      { taskNumber, place, sign },
    ]),
  );
}

/** Персонаж этой роли, который уже стоит здесь. */
export function createAt({ plan, createId }: CrewHall, role: ActorRole, spot: Spot): Character {
  const character = { ...createNewcomer(createId(), role, plan), isInside: true };
  standAt(character, spot);
  return character;
}

// Requirement: scene/workers / Гном у задачи в работе
// Requirement: scene/workers / Гном у ждущей задачи
/** Гномы у своих кубов. */
export const placeGnomes = (hall: CrewHall): Character[] =>
  hall.staging.cubes
    .filter(({ hasGnome }) => hasGnome)
    .map(({ taskNumber, place }) => ({
      ...createAt(hall, "worker", spotBeside(place, hall.plan)),
      post: { kind: PostKind.cube, taskNumber, place },
    }));

// Requirement: scene/checkers / Отдыхающие проверяющие
/** Отдыхающие всех ролей на своих местах отдыха. */
export const placeResting = (hall: CrewHall): Character[] =>
  actorRoles.flatMap((role) =>
    hall.plan.restSeats[role].slice(0, hall.staging.resting[role]).map(({ seat }, index) => ({
      ...createAt(hall, role, seat),
      post: { kind: PostKind.rest, seat: index },
    })),
  );

/** Ставит куб. Знак появляется, только если куб стоит там, где ему положено сейчас. */
export function putCube({ cubes, staging }: CrewHall, taskNumber: string, place: CubeSpot) {
  const staged = staging.cubes.find((cube) => cube.taskNumber === taskNumber);
  const isInPlace = staged && isSamePlace(staged.place, place);
  cubes.set(taskNumber, { taskNumber, place, sign: isInPlace ? staged.sign : undefined });
}

/** Куб берут в руки, и знак над ним исчезает. */
export function liftCube({ cubes }: CrewHall, taskNumber: string) {
  cubes.set(taskNumber, { taskNumber, place: undefined, sign: undefined });
}

/** Куб, к которому никто не идёт, переставляется сам: на освободившееся место или ниже в стопке. */
export function arrangeLooseCubes(hall: CrewHall) {
  const { cubes, characters, staging } = hall;
  const busy = new Set(characters.flatMap(({ steps }) => steps.flatMap(({ keys }) => keys)));
  const isLoose = ({ taskNumber, place }: StagedCube) =>
    cubes.get(taskNumber)?.place && !keysOfCube(taskNumber, place).some((key) => busy.has(key));
  for (const { taskNumber, place } of staging.cubes.filter(isLoose)) {
    putCube(hall, taskNumber, place);
  }
}
