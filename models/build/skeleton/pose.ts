import { clamp, mix } from "../geometry/numbers.ts";
import { add, subtract } from "../geometry/vectors.ts";
import type { Bone, Motion, Track, Vector } from "../model-description.ts";
import { combine, type Rotation, reverse, turn } from "./rotations.ts";

/** Где стоит кость и как она повёрнута. */
export type Place = { place: Vector; rotation: Rotation };

const sizes = { rotation: 4, translation: 3, scale: 3 } as const;

/** Номер кости по имени. */
export const boneNumber = (bones: Bone[], name: string): number =>
  bones.findIndex((bone) => bone.name === name);

/** Ставит кость на опору. Место и поворот кости даны относительно опоры. */
export const onSupport = (support: Place, { place, rotation }: Place): Place => ({
  rotation: combine(support.rotation, rotation),
  place: add(support.place, turn(support.rotation, place)),
});

/** Значение дорожки в момент `time`. */
function readTrack({ path, times, values }: Track, time: number): number[] {
  const size = sizes[path];
  const last = times.length - 1;
  let key = 0;
  while (key < last && (times[key + 1] as number) <= time) key++;
  const next = Math.min(last, key + 1);
  const [from, to] = [times[key] as number, times[next] as number];
  const share = next === key ? 0 : clamp((time - from) / (to - from));
  const valuesAt = (index: number) =>
    Array.from({ length: size }, (_, at) => values[index * size + at] as number);
  const before = valuesAt(key);
  const after = valuesAt(next);
  if (path !== "rotation") return before.map((value, at) => mix(value, after[at] as number, share));
  // Один поворот записывают двумя способами. Берём тот, до которого ближе.
  const isFar = before.reduce((sum, value, at) => sum + value * (after[at] as number), 0) < 0;
  const near = isFar ? after.map((value) => value * -1) : after;
  const mixed = before.map((value, at) => mix(value, near[at] as number, share));
  const inverse = 1 / Math.hypot(...mixed);
  return mixed.map((value) => value * inverse);
}

/** Где стоят и как повёрнуты все кости в этот момент. Без движения отдаёт исходную позу. */
export function pose(bones: Bone[], motion?: Motion, time = 0): Place[] {
  const own = bones.map(({ place, rotation }) => ({ place, rotation }) as Place);
  for (const track of motion?.tracks ?? []) {
    if (track.path === "scale") continue;
    const place = own[boneNumber(bones, track.name)] as Place;
    const value = readTrack(track, time);
    if (track.path === "rotation") place.rotation = value as Rotation;
    else place.place = value as Vector;
  }
  const places: Place[] = [];
  bones.forEach(({ parent }, index) => {
    const support = places[parent];
    const bone = own[index] as Place;
    places.push(support ? onSupport(support, bone) : bone);
  });
  return places;
}

/** Сколько секунд идёт движение. */
export const durationOf = ({ tracks }: Motion): number =>
  Math.max(...tracks.map(({ times }) => times[times.length - 1] as number));

/** Равные промежутки движения, не реже `rate` раз в секунду. */
export function momentsOf(motion: Motion, rate: number): Float32Array {
  const duration = durationOf(motion);
  const count = Math.max(2, Math.ceil(duration * rate));
  return Float32Array.from({ length: count + 1 }, (_, index) => (duration * index) / count);
}

/** Куда переехала точка, нарисованная у стоящего персонажа, вместе с костью. */
export const carry = (rest: Place, now: Place, point: Vector): Vector =>
  add(now.place, turn(now.rotation, turn(reverse(rest.rotation), subtract(point, rest.place))));
