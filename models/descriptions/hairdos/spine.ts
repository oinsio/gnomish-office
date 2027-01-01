import { clamp } from "../../build/geometry/numbers.ts";
import { add, cross, mixVectors, scale, subtract, unit } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { acrossAxis } from "./directions.ts";

const { cos, floor, max, min, sin } = Math;

/** Место возле оси хвоста и ближайшая точка самой оси. */
export type PlaceByAxis = { point: Vector; axis: Vector };

export type Spine = {
  /** Место на доле длины `share`, в сторону `angle` от оси и на расстоянии `distance` от неё. */
  placeAt: (share: number, angle: number, distance: number) => PlaceByAxis;
  /** Куда идёт ось. */
  directionAt: (share: number) => Vector;
};

type SpineMeasures = {
  /** На сколько отрезков разрезана ось. */
  segments: number;
  /** Откуда отсчитан угол вокруг оси у корня. */
  aside: Vector;
  /** Длина хвоста. По ней пряди продолжаются дальше его конца. */
  length: number;
};

type Joint = { place: Vector; along: Vector; aside: Vector };

/**
 * Ось хвоста или косы. Поперечное направление переходит от отрезка к отрезку без лишнего поворота,
 * поэтому пряди не закручиваются сами собой.
 */
export function createSpine(
  line: (share: number) => Vector,
  { segments, aside: firstAside, length }: SpineMeasures,
): Spine {
  const joints: Joint[] = [];
  let aside = firstAside;
  for (let index = 0; index <= segments; index++) {
    const next = line(min(1, (index + 1) / segments));
    const along = unit(subtract(next, line(max(0, (index - 1) / segments))));
    aside = acrossAxis(aside, along);
    joints.push({ place: line(index / segments), along, aside });
  }

  function placeAt(share: number, angle: number, distance: number): PlaceByAxis {
    const position = clamp(share) * segments;
    const index = min(segments - 1, floor(position));
    const between = position - index;
    const [from, to] = [joints[index], joints[index + 1]] as [Joint, Joint];
    const along = unit(mixVectors(from.along, to.along, between));
    const right = unit(mixVectors(from.aside, to.aside, between));
    const up = cross(along, right);
    const axis = add(
      mixVectors(from.place, to.place, between),
      scale(along, max(0, share - 1) * length),
    );
    const direction = add(scale(right, cos(angle)), scale(up, sin(angle)));
    return { point: add(axis, scale(direction, distance)), axis };
  }

  const directionAt = (share: number) => (joints[floor(share * segments)] as Joint).along;

  return { placeAt, directionAt };
}

/** Куда смотрит место возле оси. */
export const awayFromAxis = (point: Vector, { axis }: PlaceByAxis): Vector =>
  unit(subtract(point, axis));
