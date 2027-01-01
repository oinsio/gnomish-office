import { fileURLToPath } from "node:url";
import type { Vector } from "../../build/model-description.ts";
import {
  readNumbers,
  readSourceFile,
  type SourceFile,
} from "../../build/model-file/source-file.ts";
import { noRotation, type Rotation } from "../../build/skeleton/rotations.ts";
import {
  boneNamed,
  type GnomeMotion,
  isStill,
  type JointBone,
  type RoundedTrack,
} from "./skeleton-parts.ts";

// Кости, ходьба и бег взяты у человечков KayKit, а длины костей подогнаны под гномов.

/** Во сколько раз кости гномов длиннее костей человечков. */
const longerLeg = 1.7;
const longerTorso = 0.85;
const longerHand = 1.22;
/** На столько бедро отстоит от середины таза. */
const thighAside = 0.155;

/** Например: `upperarm.l`. */
const gnomeBone =
  /^(root|hips|spine|chest|head|(upperarm|lowerarm|wrist|hand|handslot|upperleg|lowerleg|foot|toes)\.[lr])$/;

/** Во сколько раз длиннее кость вдоль каждой оси. */
function stretchOf(name: string): Vector {
  if (/leg|foot|toes|hips/.test(name)) return [longerLeg, longerLeg, longerLeg];
  if (/spine|chest|head/.test(name)) return [longerTorso, longerTorso, longerTorso];
  if (name.startsWith("handslot")) return [longerHand, longerHand, longerHand];
  if (name.startsWith("upperarm")) return [1, longerTorso, 1];
  return [1, 1, 1];
}

/** Где кость стояла у человечка и где стоит у гнома. */
type Moved = { from: Vector; to: Vector };

function moveJoint(name: string, from: Vector): Moved {
  const stretch = stretchOf(name);
  const to = from.map((value, axis) => value * (stretch[axis] as number)) as Vector;
  if (name.startsWith("upperleg")) to[0] = Math.sign(from[0]) * thighAside;
  return { from, to };
}

type SourceNode = SourceFile["json"]["nodes"][number];
type SourceMotion = SourceFile["json"]["animations"][number];

/** Перечисляет кости от корня к кончикам: опора стоит раньше того, что на ней держится. */
function readBones({ json: { nodes } }: SourceFile) {
  const bones: JointBone[] = [];
  const moved = new Map<string, Moved>();
  function walk(index: number, parent: number) {
    const { name, translation = [0, 0, 0], rotation, children = [] } = nodes[index] as SourceNode;
    if (!gnomeBone.test(name)) return;
    const joint = moveJoint(name, translation as Vector);
    moved.set(name, joint);
    const r = (rotation ?? noRotation) as Rotation;
    const own = bones.push({ name, parent, place: joint.to, rotation: r }) - 1;
    for (const child of children) walk(child, own);
  }
  walk(
    nodes.findIndex(({ name }) => name === "root"),
    -1,
  );
  return { bones, moved };
}

/** Сдвиг кости растягиваем так же, как саму кость. */
function stretchTrack(values: Float32Array, name: string, { from, to }: Moved): Float32Array {
  const stretch = stretchOf(name);
  return values.map((value, at) => {
    const axis = at % 3;
    return (to[axis] as number) + (value - (from[axis] as number)) * (stretch[axis] as number);
  });
}

function readMotion(
  source: SourceFile,
  { name, channels, samplers }: SourceMotion,
  { bones, moved }: ReturnType<typeof readBones>,
): GnomeMotion {
  const tracks = channels.flatMap(({ sampler, target }): RoundedTrack[] => {
    const bone = (source.json.nodes[target.node] as SourceNode).name;
    const { path } = target;
    if (!gnomeBone.test(bone) || (path !== "rotation" && path !== "translation")) return [];
    const {
      input,
      output,
      interpolation = "LINEAR",
    } = samplers[sampler] as SourceMotion["samplers"][number];
    const time = readNumbers(source, input);
    const values = readNumbers(source, output);
    const v =
      path === "translation" ? stretchTrack(values, bone, moved.get(bone) as Moved) : values;
    const track: RoundedTrack = { name: bone, path, times: time, values: v, mode: interpolation };
    // Дорожка, которая повторяет положение кости в покое, ничего не двигает, поэтому её не пишем.
    return isStill(track, boneNamed(bones, bone)) ? [] : [track];
  });
  return { name, tracks };
}

/** Кости человечка и его движения. И те и другие подогнаны под гномов. */
export function readKaykit(): { bones: JointBone[]; clips: GnomeMotion[] } {
  const source = readSourceFile(
    fileURLToPath(new URL("../../sources/kaykit.glb", import.meta.url)),
  );
  const read = readBones(source);
  return {
    bones: read.bones,
    clips: source.json.animations.map((motion) => readMotion(source, motion, read)),
  };
}
