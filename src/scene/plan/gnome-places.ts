import type { PropRole } from "../roles.ts";
import { type Area, type Hall, type Placement, type Point, spread, Turn } from "./placement.ts";
import { wallInside } from "./walls.ts";

/** Место гнома: где он стоит или сидит и куда повёрнут. */
export type Spot = Point & { turn: number };
/** Место куба и место гнома рядом с ним. */
export type CubePlace = { cube: Point; gnome: Spot };
/** Место отдыха. Гном садится на него с места подхода. */
export type RestSeat = { seat: Spot; approach: Spot };
/** Гномы входят по одной стороне дверного проёма, а выходят по другой. */
export type Door = { entry: Spot; exit: Spot };
/** Стопки кубов стоят рядами вдоль ближней стены. Здесь записано место первой. */
export type Piles = Point & { inRow: number };

/** Точка рядом с предметом: на сколько она правее его середины и на сколько впереди. */
function beside({ x, z, turn }: Placement, right: number, ahead: number): Point {
  return {
    x: x + right * Math.cos(turn) + ahead * Math.sin(turn),
    z: z - right * Math.sin(turn) + ahead * Math.cos(turn),
  };
}

/** Работник стоит перед верстаком лицом к нему. */
const workerAhead = 1.19;
export const placeAtBench = (bench: Placement): CubePlace => ({
  cube: { x: bench.x, z: bench.z },
  gnome: { ...beside(bench, 0, workerAhead), turn: bench.turn + Turn.toFar },
});

/** Гном сидит на полу справа от верстака, а куб стоит перед ним. */
const floorSeat = { right: 1.27, gnomeAhead: -0.35, cubeAhead: 0.35 };
export const placeOnFloor = (bench: Placement): CubePlace => ({
  cube: beside(bench, floorSeat.right, floorSeat.cubeAhead),
  gnome: { ...beside(bench, floorSeat.right, floorSeat.gnomeAhead), turn: bench.turn },
});

const seatAhead = 0.15;
const approachAhead = 1.25;
const sofaSide = 0.75;
/** Насколько каждое место сдвинуто от середины предмета. На остальной мебели гномы не сидят. */
const seatsOn: Partial<Record<PropRole, number[]>> = { sofa: [-sofaSide, sofaSide], armchair: [0] };

const seatOn = (item: Placement, right: number): RestSeat => ({
  seat: { ...beside(item, right, seatAhead), turn: item.turn },
  approach: { ...beside(item, right, approachAhead), turn: item.turn },
});

/** Места отдыха на мебели зоны отдыха: два на диване и одно в кресле. */
export const placeRestSeats = (furniture: readonly Placement[]): RestSeat[] =>
  furniture.flatMap((item) => (seatsOn[item.role] ?? []).map((right) => seatOn(item, right)));

const spotsInRow = 3;
/** Шаг между местами ожидания: вдоль ряда и между рядами. */
export const spotStep = { x: 2.1, z: 1.5 };
/** Гном ждёт справа от куба и волосами не закрывает номер. Вместе они стоят посередине места. */
const waitsBeside = 0.9;

export const countSpotRows = (count: number) => Math.ceil(count / spotsInRow);

/** Места ожидания рядами от дальнего края зоны. */
export function placeWaitingSpots({ x, z }: Area, count: number): CubePlace[] {
  const rows = spread(countSpotRows(count), spotStep.z, z);
  return rows
    .flatMap((rowZ) => spread(spotsInRow, spotStep.x, x).map((spotX) => ({ x: spotX, z: rowZ })))
    .slice(0, count)
    .map((spot) => ({
      cube: { x: spot.x - waitsBeside / 2, z: spot.z },
      gnome: { x: spot.x + waitsBeside / 2, z: spot.z, turn: Turn.toNear },
    }));
}

/** Больше кубов друг на друга не ставят. */
export const cubesInPile = 3;
const pile = { step: 0.7, fromWall: 0.3 };
/** На столько метров от стопки и друг от друга стоят гномы перед ней. */
const beforePile = 0.65;

/** Ряд стопок идёт от зоны ожидания вдоль ближней стены. */
export function placePiles(hall: Hall, waitingArea: Area): Piles {
  const x = waitingArea.x - waitingArea.width / 2 - pile.step / 2;
  const leftWall = -hall.width / 2 + wallInside;
  return {
    x,
    z: hall.depth / 2 - wallInside - pile.fromWall,
    inRow: Math.floor((x - pile.fromWall - leftWall) / pile.step) + 1,
  };
}

/** Место стопки по порядку и места гномов, которые стоят перед ней: по одному на куб. */
export function pilePlace(
  { x, z, inRow }: Piles,
  index: number,
): { cube: Point; gnomes: [Spot, ...Spot[]] } {
  const row = Math.floor(index / inRow);
  const cube = { x: x - (index % inRow) * pile.step, z: z - row * pile.step };
  const gnomeAt = (level: number): Spot => ({
    x: cube.x,
    z: cube.z - beforePile * (level + 1),
    turn: Turn.toNear,
  });
  return {
    cube,
    gnomes: [
      gnomeAt(0),
      ...Array.from({ length: cubesInPile - 1 }, (_, below) => gnomeAt(below + 1)),
    ],
  };
}

const outsideDoor = 1.5;
/** Насколько каждая сторона проёма сдвинута от его середины. */
const doorSide = 0.4;

export const placeDoor = (doorway: Placement): Door => ({
  entry: { ...beside(doorway, -doorSide, -outsideDoor), turn: doorway.turn },
  exit: { ...beside(doorway, doorSide, -outsideDoor), turn: doorway.turn + Turn.toFar },
});
