import { add, mixVectors } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { boneNumber, type Place } from "../../build/skeleton/pose.ts";
import {
  around,
  between,
  combine,
  degree,
  type Rotation,
  reverse,
  toUnit,
  turn,
} from "../../build/skeleton/rotations.ts";
import type { Turn } from "./shot.ts";
import type { JointBone, RoundedTrack } from "./skeleton-parts.ts";

const { sqrt } = Math;

/** Поворот по трём углам: сначала крен, потом наклон, потом поворот в сторону. */
export const rotationOf = ([lean, aside, roll]: Turn): Rotation =>
  combine(
    around([0, 1, 0], aside * degree),
    combine(around([1, 0, 0], lean * degree), around([0, 0, 1], roll * degree)),
  );

const likeness = (a: Rotation, b: Rotation) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const opposite = ([x, y, z, w]: Rotation): Rotation => [x * -1, y * -1, z * -1, w * -1];

/** Поворот между двумя. `share` говорит, насколько он близко ко второму. */
function blendRotations(from: Rotation, to: Rotation, share: number): Rotation {
  // Один поворот записывают двумя способами. Берём тот, до которого ближе.
  const near = likeness(from, to) < 0 ? opposite(to) : to;
  const mixed = from.map((value, at) => value + ((near[at] as number) - value) * share);
  const size = sqrt(mixed.reduce((sum, value) => sum + value * value, 0));
  return mixed.map((value) => value / size) as Rotation;
}

export const blendPlaces = (from: Place, to: Place, share: number): Place => ({
  rotation: blendRotations(from.rotation, to.rotation, share),
  place: mixVectors(from.place, to.place, share),
});

/** Что записано о кости в этом кадре. */
type Written =
  | { name: string; path: "rotation"; value: Rotation }
  | { name: string; path: "translation"; value: Vector };

export type WrittenFrame = Map<string, Written>;

/** Скелет в одном кадре. Кости ставят по одной, начиная с опоры. `places` говорит, где он стоит сначала. */
export function createPuppet(bones: JointBone[], places: Place[]) {
  const written: WrittenFrame = new Map();
  const numberOf = (name: string) => boneNumber(bones, name);
  const boneOf = (name: string) => bones[numberOf(name)] as JointBone;
  const placeOf = (name: string) => places[numberOf(name)] as Place;
  const supportOf = (name: string) => places[boneOf(name).parent] as Place;

  const writeRotation = (name: string, value: Rotation) =>
    written.set(`${name} rotation`, { name, path: "rotation", value });
  const writeTranslation = (name: string, value: Vector) =>
    written.set(`${name} translation`, { name, path: "translation", value });

  /** Ставит кость, у которой опора не двигается. */
  function place(name: string, { rotation, place: t }: Place) {
    places[numberOf(name)] = { rotation, place: t };
    writeTranslation(name, t);
    writeRotation(name, rotation);
  }

  /** Поворачивает кость в мире, а место берёт у опоры. */
  function rotate(name: string, r: Rotation) {
    const support = supportOf(name);
    places[numberOf(name)] = {
      rotation: r,
      place: add(support.place, turn(support.rotation, boneOf(name).place)),
    };
    writeRotation(name, combine(reverse(support.rotation), r));
  }

  /** Ставит кость так, как она стоит на своей опоре в покое. */
  function follow(name: string) {
    const { rotation, place } = boneOf(name);
    const support = supportOf(name);
    places[numberOf(name)] = {
      rotation: combine(support.rotation, rotation),
      place: add(support.place, turn(support.rotation, place)),
    };
  }

  /** Поворачивает кость так, чтобы её направление `along` смотрело в сторону `way`. */
  function aim(name: string, along: Vector, way: Vector): Rotation {
    const still = combine(supportOf(name).rotation, boneOf(name).rotation);
    const rotation = combine(between(toUnit(turn(still, along)), way), still);
    rotate(name, rotation);
    return rotation;
  }

  /** Приближает уже записанный поворот к другому. */
  function bringCloser(name: string, to: Rotation, share: number) {
    const known = written.get(`${name} rotation`) as Extract<Written, { path: "rotation" }>;
    writeRotation(name, blendRotations(known.value, to, share));
  }

  return { written, boneOf, placeOf, place, rotate, follow, aim, bringCloser };
}

export type Puppet = ReturnType<typeof createPuppet>;

/** Складывает записанные кадры в дорожки. */
export function tracksOf(frames: WrittenFrame[], time: Float32Array): RoundedTrack[] {
  const first = frames[0] as WrittenFrame;
  return [...first].map(([key, { name, path }]) => {
    const values: number[][] = [];
    for (const frame of frames) {
      const written = frame.get(key) as Written;
      const before = values.at(-1);
      // Один поворот записывают двумя способами. Соседние кадры пишем одинаково, иначе кость крутанётся.
      const isFar =
        written.path === "rotation" &&
        before !== undefined &&
        likeness(before as Rotation, written.value) < 0;
      values.push(isFar ? opposite(written.value as Rotation) : written.value);
    }
    return { name, path, times: time, values: Float32Array.from(values.flat()), mode: "LINEAR" };
  });
}
