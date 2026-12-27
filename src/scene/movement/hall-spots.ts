import { Role } from "../../workshop/staff.ts";
import {
  type BenchPlace,
  type CheckedPlace,
  type CubePlace,
  cubesInPile,
  type FloorPlan,
  type Point,
  pilePlace,
  type Spot,
} from "../plan/floor-plan.ts";
import type { ActorRole } from "../roles.ts";
import { type CubeSpot, isAtStation, PlaceKind } from "./staging.ts";

/** Места такого же вида: на том же участке или в зоне ожидания. У стопок отдельных мест в плане нет. */
function placesLike(place: CubeSpot, { stations, waitingSpots }: FloorPlan): CubePlace[] {
  switch (place.kind) {
    case PlaceKind.bench:
      return stations[place.stationIndex]?.benches ?? [];
    case PlaceKind.floor:
      return stations[place.stationIndex]?.floorSeats ?? [];
    case PlaceKind.waiting:
      return waitingSpots;
    case PlaceKind.pile:
      return [];
  }
}

function findPlace(place: CubeSpot, plan: FloorPlan): CubePlace {
  const found = placesLike(place, plan)[place.index];
  if (!found) throw new Error(`В плане нет места ${JSON.stringify(place)}`);
  return found;
}

/** В какой по счёту стопке лежит куб и сколько кубов под ним. */
export const placeInPiles = ({ index }: CubeSpot) => ({
  pile: Math.floor(index / cubesInPile),
  level: index % cubesInPile,
});

/** Место гнома рядом с кубом, который стоит здесь. */
export function spotBeside(place: CubeSpot, plan: FloorPlan): Spot {
  if (place.kind !== PlaceKind.pile) return findPlace(place, plan).gnome;
  const { pile, level } = placeInPiles(place);
  const { gnomes } = pilePlace(plan.piles, pile);
  return gnomes[level] ?? gnomes[0];
}

type VisitSpots = { floor: Spot; benchTop: Spot | undefined };

// Requirement: scene/checkers / Котёнок на верстаке
/** Где у куба стоит котёнок, судья или арбитр. На верстак запрыгивает только котёнок. */
export function visitSpots(
  { role, place }: { role: ActorRole; place: CubeSpot },
  { stations }: FloorPlan,
): VisitSpots {
  const station = isAtStation(place) ? stations[place.stationIndex] : undefined;
  const isBench = place.kind === PlaceKind.bench;
  const places: (CheckedPlace & Partial<BenchPlace>)[] | undefined = isBench
    ? station?.benches
    : station?.floorSeats;
  const found = places?.[place.index];
  if (!found)
    throw new Error(`Проверять можно только на участке, а не здесь: ${JSON.stringify(place)}`);
  if (role !== Role.kitten) return { floor: found.guest, benchTop: undefined };
  return { floor: found.kitten, benchTop: found.benchTop };
}

/** Где на полу стоит куб и сколько кубов под ним. */
export function pointOfCube(place: CubeSpot, plan: FloorPlan): Point & { level: number } {
  if (place.kind !== PlaceKind.pile) return { ...findPlace(place, plan).cube, level: 0 };
  const { pile, level } = placeInPiles(place);
  return { ...pilePlace(plan.piles, pile).cube, level };
}
