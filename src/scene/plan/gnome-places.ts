import type { ActorRole, PropRole } from "../roles.ts";
import { type Area, type Hall, type Placement, type Point, spread, Turn } from "./placement.ts";
import { wallInside } from "./walls.ts";

/** Место гнома: где он стоит или сидит и куда повёрнут. */
export type Spot = Point & { turn: number };
/** Место куба и место гнома рядом с ним. */
export type CubePlace = { cube: Point; gnome: Spot };
/** Место куба, к которому приходят проверяющие. Судья и арбитр встают на одно место гостя. */
export type CheckedPlace = CubePlace & { kitten: Spot; guest: Spot };
/** У верстака котёнок с пола запрыгивает на стол рядом с кубом. */
export type BenchPlace = CheckedPlace & { benchTop: Spot };
/** Место отдыха. Персонаж занимает его с места подхода. */
export type RestSeat = { seat: Spot; approach: Spot; on: RestFurniture };
/** Мебель, на которой отдыхают. */
export type RestFurniture = Extract<PropRole, "sofa" | "armchair" | "arbiterSeat" | "catBed">;
/** Места отдыха каждой роли. */
export type RestSeats = Record<ActorRole, RestSeat[]>;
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

/** Из этой точки персонаж смотрит на куб. */
const facing = (from: Point, cube: Point): Spot => ({
  ...from,
  turn: Math.atan2(cube.x - from.x, cube.z - from.z),
});

/** Работник стоит перед верстаком лицом к нему, а проверяющие по бокам от работника. */
const workerAhead = 1.19;
const checkerSide = 0.75;
/** Котёнок стоит на столе слева от куба и не закрывает его от человека. */
const benchTopSide = 0.55;
export function placeAtBench(bench: Placement): BenchPlace {
  const cube = { x: bench.x, z: bench.z };
  return {
    cube,
    gnome: { ...beside(bench, 0, workerAhead), turn: bench.turn + Turn.toFar },
    kitten: facing(beside(bench, -checkerSide, workerAhead), cube),
    guest: facing(beside(bench, checkerSide, workerAhead), cube),
    benchTop: facing(beside(bench, -benchTopSide, 0), cube),
  };
}

/**
 * Гном сидит на полу справа от верстака, а куб стоит перед ним. Проверяющие стоят ещё правее,
 * поэтому проход перед верстаками остаётся свободным.
 */
const floorSeat = { right: 1.27, gnomeAhead: -0.35, cubeAhead: 0.35 };
const besideFloorSeat = { right: 1.9, kittenAhead: 0.5, guestAhead: -0.45 };
export function placeOnFloor(bench: Placement): CheckedPlace {
  const cube = beside(bench, floorSeat.right, floorSeat.cubeAhead);
  const { right, kittenAhead, guestAhead } = besideFloorSeat;
  return {
    cube,
    gnome: { ...beside(bench, floorSeat.right, floorSeat.gnomeAhead), turn: bench.turn },
    kitten: facing(beside(bench, right, kittenAhead), cube),
    guest: facing(beside(bench, right, guestAhead), cube),
  };
}

const seatAhead = 0.15;
const approachAhead = 1.25;
const sofaSide = 0.75;
/** Насколько каждое место сдвинуто от середины предмета. На остальной мебели гномы не сидят. */
const seatsOn = { sofa: [-sofaSide, sofaSide], armchair: [0] } as const;
const workerFurniture = Object.keys(seatsOn) as (keyof typeof seatsOn)[];

const seatOn = (on: RestFurniture, item: Placement, right = 0): RestSeat => ({
  on,
  seat: { ...beside(item, right, seatAhead), turn: item.turn },
  approach: { ...beside(item, right, approachAhead), turn: item.turn },
});

/** Места отдыха на мебели зоны отдыха: два на диване и одно в кресле. */
const placeWorkerSeats = (furniture: readonly Placement[]): RestSeat[] =>
  furniture.flatMap((item) => {
    const on = workerFurniture.find((role) => role === item.role);
    return on ? seatsOn[on].map((right) => seatOn(on, item, right)) : [];
  });

/** Котёнок лежит посередине лежанки. */
const bedOn = (item: Placement): RestSeat => ({
  ...seatOn("catBed", item),
  seat: { x: item.x, z: item.z, turn: item.turn },
});

/** Места отдыха всех ролей: работников в зоне отдыха, остальных в зоне проверяющих. */
export function placeRestSeats(
  restFurniture: readonly Placement[],
  checkersFurniture: readonly Placement[],
): RestSeats {
  const itemsOf = (role: PropRole) => checkersFurniture.filter((item) => item.role === role);
  return {
    worker: placeWorkerSeats(restFurniture),
    judge: itemsOf("armchair").map((item) => seatOn("armchair", item)),
    arbiter: itemsOf("arbiterSeat").map((item) => seatOn("arbiterSeat", item)),
    kitten: itemsOf("catBed").map(bedOn),
  };
}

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
