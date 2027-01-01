import { fileURLToPath } from "node:url";
import { length, scale } from "../../build/geometry/vectors.ts";
import type { Vector } from "../../build/model-description.ts";
import {
  readNumbers,
  readSourceFile,
  type SourceFile,
} from "../../build/model-file/source-file.ts";
import {
  around,
  combine,
  degree,
  noRotation,
  type Rotation,
  reverse,
} from "../../build/skeleton/rotations.ts";
import { isStill, type RoundedTrack, type Skeleton } from "../motions/skeleton-parts.ts";
import {
  addedTailBones,
  type Joint,
  kittenJoints,
  type Lid,
  splitTailBone,
} from "./kitten-bones.ts";
import { napTracks } from "./nap.ts";

// Кости и движения взяты у кота Vuena. Веки там выдвигались из головы, а здесь опускаются поворотом.

const { acos, hypot, min } = Math;

/** На сколько поднимается веко, когда глаз открывается. */
const openTurn = 118 * degree;
/** Во сколько раз веко больше, когда оно открыто и когда закрыто. */
const hiddenSize = 0.88;
const shutSize = 1.1;
/** На столько выдвигалось закрытое веко у кота Vuena. */
const sourceLidTravel = 0.0525;

type SourceMotion = SourceFile["json"]["animations"][number];
type Values = Pick<RoundedTrack, "times" | "values" | "mode">;

/** Часть поворота. */
function portionOf([x, y, z, w]: Rotation, share: number): Rotation {
  // Один поворот записывают двумя способами. Берём тот, в котором угол меньше.
  const sign = w < 0 ? -1 : 1;
  const angle = 2 * acos(min(1, sign * w));
  return angle < 1e-5 ? noRotation : around([sign * x, sign * y, sign * z], angle * share);
}

/** Сдвиг кости растягиваем во столько раз, во сколько она стала длиннее. */
function stretchShift({ name, was, place }: Joint, { times, values, mode }: Values): RoundedTrack {
  const before = length(was);
  const stretch = before ? length(place) / before : 1;
  return {
    name,
    path: "translation",
    times,
    mode,
    values: values.map((value, at) => {
      const axis = at % 3;
      return (place[axis] as number) + (value - (was[axis] as number)) * stretch;
    }),
  };
}

/** Делит изгиб хвоста поровну между костью кота Vuena и тремя добавленными. */
function splitTailBend({ name, rotation }: Joint, { times, values, mode }: Values): RoundedTrack[] {
  const bends = Array.from(times, (_, frame) => {
    const turned = [...values.slice(frame * 4, frame * 4 + 4)] as Rotation;
    return portionOf(combine(reverse(rotation), turned), 1 / 4);
  });
  const track = (bone: string, turns: Rotation[]): RoundedTrack => ({
    name: bone,
    path: "rotation",
    times,
    mode,
    values: Float32Array.from(turns.flat()),
  });
  return [
    track(
      name,
      bends.map((bend) => combine(rotation, bend)),
    ),
    ...addedTailBones.map((bone) => track(bone, bends)),
  ];
}

/** Переделывает дорожку кота Vuena. Кость, которой у котёнка нет, пропускает. */
function adaptTrack(joint: Joint | undefined, path: string, values: Values): RoundedTrack[] {
  if (!joint) return [];
  if (path === "translation") return [stretchShift(joint, values)];
  if (path !== "rotation") return [];
  if (joint.name === splitTailBone) return splitTailBend(joint, values);
  return [{ name: joint.name, path, ...values }];
}

/** Движение век. `blink` это сдвиг век у кота Vuena: чем он больше, тем сильнее закрыт глаз. */
function moveLids(lids: Lid[], blink: Values | undefined): RoundedTrack[] {
  const time = blink?.times ?? Float32Array.of(0);
  const shut = Array.from(time, (_, frame) => {
    if (!blink) return 0;
    return min(1, hypot(...blink.values.slice(frame * 3, frame * 3 + 3)) / sourceLidTravel);
  });
  const turnsOf = (axis: Vector) => shut.flatMap((share) => around(axis, -openTurn * (1 - share)));
  const sizes = shut.flatMap((share) =>
    scale([1, 1, 1], hiddenSize + (shutSize - hiddenSize) * share),
  );
  const mode = "LINEAR";
  return lids.flatMap(({ name, axis }): RoundedTrack[] => [
    { name, path: "rotation", times: time, mode, values: Float32Array.from(turnsOf(axis)) },
    { name, path: "scale", times: time, mode, values: Float32Array.from(sizes) },
  ]);
}

/** Веки спящего котёнка закрыты и не двигаются. */
const shutLids = (lids: Lid[]): RoundedTrack[] =>
  lids.map(({ name }) => ({
    name,
    path: "scale",
    times: Float32Array.of(0),
    mode: "LINEAR",
    values: Float32Array.of(shutSize, shutSize, shutSize),
  }));

/** Дорожки движения, переделанные под котёнка. */
function adaptMotion(
  source: SourceFile,
  { channels, samplers }: SourceMotion,
  joints: Joint[],
  lids: Lid[],
): RoundedTrack[] {
  let blink: Values | undefined;
  const tracks = channels.flatMap(({ sampler, target: { node, path } }) => {
    const {
      input,
      output,
      interpolation = "LINEAR",
    } = samplers[sampler] as SourceMotion["samplers"][number];
    const values: Values = {
      times: readNumbers(source, input),
      values: readNumbers(source, output),
      mode: interpolation,
    };
    const name = source.json.nodes[node]?.name;
    if (name === "Lids" && path === "translation") blink = values;
    return adaptTrack(
      joints.find((joint) => joint.name === name),
      path,
      values,
    );
  });
  return [...tracks, ...moveLids(lids, blink)];
}

/** Кости и движения котёнка. */
export function kittenRig(): Skeleton {
  const source = readSourceFile(
    fileURLToPath(new URL("../../sources/kitten.glb", import.meta.url)),
  );
  const { joints, lids } = kittenJoints(source);
  const isMoving = (track: RoundedTrack) =>
    track.path === "scale" ||
    !isStill(track, joints.find(({ name }) => name === track.name) as Joint);
  return {
    bones: joints.map(({ name, parent, place, rotation }) => ({
      name,
      parent,
      place,
      rotation,
    })),
    clips: source.json.animations.map((motion) => {
      const tracks =
        motion.name === "sleep"
          ? [...shutLids(lids), ...napTracks(joints)]
          : adaptMotion(source, motion, joints, lids);
      return { name: motion.name, tracks: tracks.filter(isMoving) };
    }),
  };
}
