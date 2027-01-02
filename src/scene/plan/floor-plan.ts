import type { Pipeline } from "../../workshop/pipeline.ts";
import type { CheckersStaff } from "../../workshop/staff.ts";
import type { WorkLimit } from "../../workshop/work-limit.ts";
import {
  type BenchPlace,
  type CheckedPlace,
  type CubePlace,
  cubesInPile,
  type Door,
  type Piles,
  pilePlace,
  placeDoor,
  placePiles,
  placeRestSeats,
  placeWaitingSpots,
  type RestFurniture,
  type RestSeat,
  type RestSeats,
  type Spot,
} from "./gnome-places.ts";
import { findOccupiedFloor } from "./occupied-floor.ts";
import { type Area, type Hall, type Placement, type Point, Turn } from "./placement.ts";
import { countPlaces, type Places } from "./places.ts";
import { arrangeStations, type Station } from "./stations.ts";
import { buildFloor, buildWalls, placeDoorway, WallSide, wallPiece } from "./walls.ts";
import { arrangeCheckers, arrangeRest, arrangeWaiting, placeZone } from "./zones.ts";

export {
  type Area,
  type BenchPlace,
  type CheckedPlace,
  type CubePlace,
  cubesInPile,
  type Hall,
  type Placement,
  type Point,
  pilePlace,
  type RestFurniture,
  type RestSeat,
  type Spot,
  WallSide,
};

/** Где что стоит в цехе. О моделях и рисовании план не знает. */
export type FloorPlan = {
  hall: Hall;
  places: Places;
  /** Участки в порядке этапов конвейера. */
  stations: Station[];
  restArea: Area;
  checkersArea: Area;
  waitingArea: Area;
  furniture: Placement[];
  floor: Placement[];
  walls: Record<WallSide, Placement[]>;
  /** Место вывески на дальней стене. Висит ли она, план не знает. */
  signPlace: Placement;
  door: Door;
  restSeats: RestSeats;
  waitingSpots: CubePlace[];
  piles: Piles;
  /** Пол, по которому нельзя пройти. */
  occupied: Area[];
};

/** Свободный пол между стеной и всем, что стоит в зале. */
const besideWalls = 1;
/** Проход между участками и зонами. */
const passage = 2;
/** Свободный пол перед дверью. Проверяющие его не занимают. */
const doorDepth = 7;
/** Вывеска висит перед стеной, а не внутри неё. */
const signGap = 0.7;

const toWholePieces = (length: number) => Math.ceil(length / wallPiece) * wallPiece;

// Requirement: scene/floor-plan / Участки по этапам
// Requirement: scene/floor-plan / Зал без пересечений
// Requirement: scene/floor-plan / Места для гномов
// Requirement: scene/floor-plan / Место на верстаке
// Requirement: scene/floor-plan / Один конвейер даёт один план
/** Строит цех: слева проверяющие и дверь, посередине участки, справа зоны отдыха и ожидания. */
export function buildFloorPlan(
  { stages }: Pipeline,
  workLimit: WorkLimit,
  staff: CheckersStaff,
): FloorPlan {
  const places = countPlaces(stages.length, workLimit, staff);
  const middle = arrangeStations(stages, places.workbenchesPerStation);
  const checkers = arrangeCheckers(places);
  const rest = arrangeRest(places);
  const waiting = arrangeWaiting(places);

  const sideWidth = Math.max(checkers.width, rest.width, waiting.width) + passage + besideWalls;
  const hall: Hall = {
    width: toWholePieces(middle.size.width + 2 * sideWidth),
    depth: toWholePieces(
      2 * besideWalls +
        Math.max(
          middle.size.depth + passage,
          checkers.depth + doorDepth,
          rest.depth + passage + waiting.depth,
        ),
    ),
  };
  const left = -hall.width / 2 + besideWalls;
  const right = hall.width / 2 - besideWalls;
  const far = -hall.depth / 2 + besideWalls;
  const near = hall.depth / 2 - besideWalls;

  const checkersZone = placeZone(checkers, left + checkers.width / 2, far + checkers.depth / 2);
  const restZone = placeZone(rest, right - rest.width / 2, far + rest.depth / 2);
  const waitingZone = placeZone(waiting, right - waiting.width / 2, near - waiting.depth / 2);
  const furniture = [
    ...middle.workbenches,
    ...checkersZone.furniture,
    ...restZone.furniture,
    ...waitingZone.furniture,
  ];
  const doorway = placeDoorway(hall);
  return {
    hall,
    places,
    stations: middle.stations,
    restArea: restZone.area,
    checkersArea: checkersZone.area,
    waitingArea: waitingZone.area,
    furniture,
    floor: buildFloor(hall),
    walls: buildWalls(hall),
    signPlace: {
      role: "statusSign",
      x: 0,
      z: -hall.depth / 2 + signGap,
      turn: Turn.toNear,
    },
    door: placeDoor(doorway),
    restSeats: placeRestSeats(restZone.furniture, checkersZone.furniture),
    waitingSpots: placeWaitingSpots(waitingZone.area, places.waitingSpots),
    piles: placePiles(hall, waitingZone.area),
    occupied: findOccupiedFloor(hall, furniture, doorway),
  };
}
