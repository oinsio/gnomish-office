import {
  type CubePlace,
  cubesInPile,
  type FloorPlan,
  type Point,
  pilePlace,
  type Spot,
} from "../plan/floor-plan.ts";
import { type CubeSpot, isAtStation, PlaceKind } from "./staging.ts";

/** Место верстака, места на полу или места ожидания в плане. */
function findPlace(place: CubeSpot, { stations, waitingSpots }: FloorPlan): CubePlace {
  const { benches = [], floorSeats = [] } =
    (isAtStation(place) && stations[place.stationIndex]) || {};
  const places = {
    [PlaceKind.bench]: benches,
    [PlaceKind.floor]: floorSeats,
    [PlaceKind.waiting]: waitingSpots,
    [PlaceKind.pile]: [],
  }[place.kind];
  const found = places[place.index];
  if (!found) throw new Error(`В плане нет места ${JSON.stringify(place)}`);
  return found;
}

/** Место гнома рядом с кубом, который стоит здесь. */
export function spotBeside(place: CubeSpot, plan: FloorPlan): Spot {
  if (place.kind !== PlaceKind.pile) return findPlace(place, plan).gnome;
  const { gnomes } = pilePlace(plan.piles, Math.floor(place.index / cubesInPile));
  return gnomes[place.index % cubesInPile] ?? gnomes[0];
}

/** Где на полу стоит куб и сколько кубов под ним. */
export function pointOfCube(place: CubeSpot, plan: FloorPlan): Point & { level: number } {
  if (place.kind !== PlaceKind.pile) return { ...findPlace(place, plan).cube, level: 0 };
  const { cube } = pilePlace(plan.piles, Math.floor(place.index / cubesInPile));
  return { ...cube, level: place.index % cubesInPile };
}
