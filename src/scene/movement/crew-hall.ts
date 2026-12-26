import type { FloorPlan, RestSeat } from "../plan/floor-plan.ts";
import type { SignRole } from "../roles.ts";
import type { Floor } from "./floor-path.ts";
import { createNewcomer, type Gnome, keyOfTask, keysOfPlace, PostKind, standAt } from "./gnome.ts";
import { spotBeside } from "./hall-spots.ts";
import { type CubeSpot, isSamePlace, type StagedCube, type Staging } from "./staging.ts";

/** Куб в зале. Пока его несут, места у него нет. */
export type ShownCube = {
  taskNumber: string;
  place: CubeSpot | undefined;
  sign: SignRole | undefined;
};

/** Зал с гномами и кубами. Расстановка говорит, где всё должно оказаться. */
export type CrewHall = {
  plan: FloorPlan;
  floor: Floor;
  staging: Staging;
  gnomes: Gnome[];
  cubes: Map<string, ShownCube>;
  /** Номер для следующего гнома. */
  createId: () => number;
};

/** Место отдыха с этим номером. */
export function seatAt({ restSeats }: FloorPlan, index: number): RestSeat {
  const seat = restSeats[index];
  if (!seat) throw new Error(`В плане нет места отдыха ${index}`);
  return seat;
}

// Requirement: scene/workers / Все на местах при входе
// Requirement: scene/workers / Гном у задачи в работе
// Requirement: scene/workers / Гном у ждущей задачи
/** Ставит все кубы и всех гномов туда, где им положено, без ходьбы. */
export function placeAtOnce(hall: CrewHall) {
  const { plan, staging, createId } = hall;
  const createAt = (spot: Parameters<typeof standAt>[1], post: Gnome["post"]) => {
    const gnome = { ...createNewcomer(createId(), plan), isInside: true, post };
    standAt(gnome, spot);
    return gnome;
  };
  hall.cubes = new Map(
    staging.cubes.map(({ taskNumber, place, sign }) => [taskNumber, { taskNumber, place, sign }]),
  );
  hall.gnomes = [
    ...staging.cubes
      .filter(({ hasGnome }) => hasGnome)
      .map(({ taskNumber, place }) =>
        createAt(spotBeside(place, plan), { kind: PostKind.cube, taskNumber, place }),
      ),
    ...plan.restSeats
      .slice(0, staging.resting)
      .map(({ seat }, index) => createAt(seat, { kind: PostKind.rest, seat: index })),
  ];
}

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
  const { cubes, gnomes, staging } = hall;
  const busy = new Set(gnomes.flatMap(({ steps }) => steps.flatMap(({ keys }) => keys)));
  const isLoose = ({ taskNumber, place }: StagedCube) =>
    cubes.get(taskNumber)?.place &&
    ![keyOfTask(taskNumber), ...keysOfPlace(place)].some((key) => busy.has(key));
  for (const { taskNumber, place } of staging.cubes.filter(isLoose)) {
    putCube(hall, taskNumber, place);
  }
}
