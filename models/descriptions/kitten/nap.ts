import { clamp, mix } from "../../build/geometry/numbers.ts";
import { add, cross, dot, scale, subtract } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import { boneNumber, type Place, pose } from "../../build/skeleton/pose.ts";
import {
  around,
  between,
  combine,
  degree,
  type Rotation,
  reverse,
  rotationOfAxes,
  toUnit,
  turn,
} from "../../build/skeleton/rotations.ts";
import type { JointBone, RoundedTrack } from "../motions/skeleton-parts.ts";
import { HEAD } from "./joints.ts";
import { TAIL, tailBone } from "./tail.ts";

// Сон клубком. У кота Vuena спящий котёнок лежал на животе и держал голову на весу. Здесь поза своя,
// по фотографиям: котёнок лежит на левом боку, спина свёрнута дугой, щека лежит на задних лапах, а
// хвост обнимает его спереди. Пол, то есть верх овчины, проходит на высоте ноль.

const { abs, cos, max, PI, sin } = Math;

const seconds = 6;
const framesPerSecond = 4;
/** Сколько секунд длится один вдох с выдохом. */
const breathSeconds = 3;

/** Кости спины и места на спине стоящего котёнка, которые они ведут. */
const BACK_BONES: [bone: string, z: number][] = [
  ["Hips", -0.19],
  ["Waist", -0.09],
  ["Spine", 0.01],
  ["Chest", 0.11],
];

/** Дуга спины: её радиус, угол у середины спины, середина круга на полу и высота над полом. */
const ARC = { radius: 0.18, angle: -22 * degree, x: -0.2, z: -0.03, height: 0.14 };
/** Высота середины спины у стоящего котёнка. */
const spineHeight = 0.3;
/** Насколько котёнок завалился на бок у крестца и у плеч. */
const LEAN: [atHips: number, atShoulders: number] = [72 * degree, 62 * degree];

/** Голова: её место, куда смотрит нос и куда макушка. */
const HEAD_PLACE: Vector = [0.08, 0.262, 0.03];
const NOSE_WAY: Vector = [-0.3, -0.1, 0.95];
const CROWN_WAY: Vector = [0.85, 0.55, 0.1];

/** Как согнута лапа: углы бедра и голени от туловища и наклон в сторону, в градусах. */
type NapLeg = { leg: string; side: string; thigh: number; shin: number; aside: number };

const NAP_LEGS: NapLeg[] = [
  { leg: "Back", side: "_L", thigh: 52, shin: 95, aside: -26 },
  { leg: "Back", side: "_R", thigh: 40, shin: 88, aside: -14 },
  { leg: "Front", side: "_L", thigh: -20, shin: 60, aside: -30 },
  { leg: "Front", side: "_R", thigh: -10, shin: 70, aside: -20 },
];

/** Куда смотрит каждая косточка хвоста и насколько она поднимается, когда кончик вздрагивает. */
const NAP_TAIL: [way: Vector, flick: number][] = [
  [[0.05, -0.42, 0.9], 0],
  [[0.75, -0.05, 0.65], 0],
  [[1, 0, 0.1], 0.02],
  [[1, 0, -0.05], 0.1],
  [[0.95, 0, -0.3], 0.3],
];

/** Место кости и то, насколько она повёрнута по сравнению со стоящим котёнком. */
type Laid = Place & { turned: Rotation };

/** Кости, которые уже лежат в этом кадре. */
function createNapPose(bones: JointBone[], rest: Place[]) {
  const laid = new Map<string, Laid>();
  const restOf = (name: string) => rest[boneNumber(bones, name)] as Place;
  const laidOf = (name: string) => laid.get(name) as Laid;

  /** Ставит кость так, чтобы точка `from` стоящего котёнка попала в `to`, а всё вокруг неё повернулось. */
  function lay(name: string, from: Vector, to: Vector, turned: Rotation) {
    const { rotation, place } = restOf(name);
    laid.set(name, {
      rotation: combine(turned, rotation),
      place: add(to, turn(turned, subtract(place, from))),
      turned,
    });
  }

  /** Куда переехала точка, которая держится за лежащую кость. */
  function carried(bone: string, point: Vector): Vector {
    const { place, turned } = laidOf(bone);
    return add(place, turn(turned, subtract(point, restOf(bone).place)));
  }

  return { laid, restOf, laidOf, lay, carried };
}

type NapPose = ReturnType<typeof createNapPose>;

/** Место на дуге спины. `breath` это вдох от 0 до 1. */
function spineAt(z: number, breath: number): { middle: Vector; turned: Rotation } {
  const angle = ARC.angle + z / ARC.radius;
  const lean = mix(...LEAN, clamp((z + 0.19) / 0.3));
  const outX = sin(angle);
  const outZ = -cos(angle);
  const puff = 0.007 * breath * sin(PI * clamp((z + 0.28) / 0.5));
  const along: Vector = [cos(angle), 0, sin(angle)];
  const up: Vector = [outX * sin(lean), cos(lean), outZ * sin(lean)];
  return {
    middle: [
      ARC.x + outX * (ARC.radius + puff),
      ARC.height + puff,
      ARC.z + outZ * (ARC.radius + puff),
    ],
    turned: rotationOfAxes(cross(up, along), up, along),
  };
}

function laySpine({ lay }: NapPose, breath: number) {
  for (const [name, z] of BACK_BONES) {
    const { middle, turned } = spineAt(z, breath);
    lay(name, [0, spineHeight, z], middle, turned);
  }
}

function layHeadAndNeck({ lay }: NapPose, breath: number) {
  const head = add(HEAD_PLACE, [0, 0.003 * breath, 0]);
  const ahead = toUnit(NOSE_WAY);
  const leftward = toUnit(cross(CROWN_WAY, ahead));
  lay("Head", HEAD, head, rotationOfAxes(leftward, cross(ahead, leftward), ahead));

  const { middle, turned } = spineAt(0.12, breath);
  const up = toUnit(subtract(head, middle));
  const side = turn(turned, [1, 0, 0]);
  const aside = toUnit(subtract(side, scale(up, dot(side, up))));
  lay(
    "Neck",
    [0, 0.36, 0.12],
    add(middle, scale(up, 0.05)),
    rotationOfAxes(aside, up, cross(aside, up)),
  );
}

/** Лапы сгибаются вперёд, к голове. Угол ноль значит, что лапа смотрит от живота прямо. */
function layLegs({ lay, laidOf, restOf, carried }: NapPose) {
  for (const { leg, side, thigh, shin, aside } of NAP_LEGS) {
    const support = leg === "Back" ? "Hips" : "Chest";
    const upper = `${leg}UpperLeg${side}`;
    const lower = `${leg}LowerLeg${side}`;
    const bent = (angle: number) =>
      combine(
        laidOf(support).turned,
        combine(around([0, 0, 1], aside * degree), around([1, 0, 0], -angle * degree)),
      );
    lay(upper, restOf(upper).place, carried(support, restOf(upper).place), bent(thigh));
    lay(lower, restOf(lower).place, carried(upper, restOf(lower).place), bent(shin));
  }
}

/** Насколько хвост вздрагивает в этот момент. */
const flickAt = (time: number) =>
  time > 3.4 && time < 4.6 ? max(0, sin(((time - 3.4) / 1.2) * PI)) : 0;

/** Хвост лежит на полу и огибает котёнка спереди. */
function layTail({ lay, laidOf, restOf, carried }: NapPose, time: number) {
  const joints = [...NAP_TAIL.map((_, index) => restOf(tailBone(index)).place), TAIL(1)];
  let place = carried("Hips", joints[0] as Vector);
  let { turned } = laidOf("Hips");
  NAP_TAIL.forEach(([[x, y, z], flick], index) => {
    const from = joints[index] as Vector;
    const along = subtract(joints[index + 1] as Vector, from);
    const way = toUnit([x, y + flickAt(time) * flick, z]);
    turned = combine(between(toUnit(turn(turned, along)), way), turned);
    lay(tailBone(index), from, place, turned);
    place = add(place, turn(turned, along));
  });
}

/** Правое ухо иногда вздрагивает. */
const earTwitch = (time: number): Rotation =>
  around([0, 0, 1], max(0, 1 - abs(time - 4.75) / 0.3) * 0.22);

/** Кость на своей опоре. */
const onSupport = (support: Place, { place, rotation }: Place): Place => ({
  rotation: combine(support.rotation, rotation),
  place: add(support.place, turn(support.rotation, place)),
});

/** Положение кости относительно её опоры. */
const fromSupport = (support: Place, { place, rotation }: Place): Place => {
  const back = reverse(support.rotation);
  return { rotation: combine(back, rotation), place: turn(back, subtract(place, support.place)) };
};

/** Положение каждой кости относительно опоры в этот момент сна. */
function napAt(bones: JointBone[], rest: Place[], time: number): Place[] {
  const napPose = createNapPose(bones, rest);
  const breath = 0.5 - 0.5 * cos((time / breathSeconds) * 2 * PI);
  laySpine(napPose, breath);
  layHeadAndNeck(napPose, breath);
  layLegs(napPose);
  layTail(napPose, time);

  const places: Place[] = [];
  return bones.map(({ name, parent, place: t, rotation }) => {
    const support = places[parent];
    const still = {
      place: t,
      rotation: combine(rotation, name === "Ear_R" ? earTwitch(time) : around([0, 0, 1], 0)),
    };
    const place = napPose.laid.get(name) ?? (support ? onSupport(support, still) : still);
    places.push(place);
    return support ? fromSupport(support, place) : place;
  });
}

/** Движение спящего котёнка. Веки задаёт скелет, потому что он же их и открывает. */
export function napTracks(bones: JointBone[]): RoundedTrack[] {
  const rest = pose(bones);
  const time = Float32Array.from(
    { length: seconds * framesPerSecond + 1 },
    (_, frame) => frame / framesPerSecond,
  );
  const frames = Array.from(time, (moment) => napAt(bones, rest, moment));
  return bones.flatMap(({ name }, index): RoundedTrack[] => {
    if (/^(Lid|Root)/.test(name)) return [];
    const own = frames.map((places) => places[index] as Place);
    const turns = Float32Array.from(own.flatMap(({ rotation }) => rotation));
    const shifts = Float32Array.from(own.flatMap(({ place }) => place));
    return [
      { name, path: "rotation", times: time, mode: "LINEAR", values: turns },
      { name, path: "translation", times: time, mode: "LINEAR", values: shifts },
    ];
  });
}
