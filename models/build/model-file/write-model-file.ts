import type { Bone, Material, Motion, Track } from "../model-description.ts";
import type { BoundPart } from "./bind-bones.ts";
import { invert, restMatrices } from "./bone-matrices.ts";
import { createFileData, type FileData, Target } from "./file-data.ts";
import { joinGlb } from "./glb-container.ts";

/** Всё, из чего складывается файл модели. Картинки уже сжаты. */
export type ModelContents = {
  parts: BoundPart[];
  bones: Bone[];
  motions: Motion[];
  materials: Material[];
  images: Buffer[];
  /** Название модели и откуда взяты скелет и движения. */
  about: { title: string; license: string };
};

const vertexView = { target: Target.vertices };
const webpExtension = "EXT_texture_webp";
const requiredExtensions = ["KHR_mesh_quantization", webpExtension];

/** Наибольшие целые числа, которыми записаны доли от 0 до 1 и от -1 до 1. */
const Whole = { byte: 255, short: 65535, signedByte: 127, signedShort: 32767 } as const;
/** Столько вершин можно назвать короткими номерами. */
const shortIndexLimit = 65536;

const limitToUnit = (value: number) => Math.max(0, Math.min(1, value));
const toBytes = (values: ArrayLike<number>) =>
  Uint8Array.from(values, (value) => Math.round(limitToUnit(value) * Whole.byte));

/** Границы координат по каждой оси. `farthest` задаёт, с чего начинать поиск. */
function boundsOf(points: ArrayLike<number>, farthest: number) {
  const min = [farthest, farthest, farthest];
  const max = [-farthest, -farthest, -farthest];
  for (let i = 0; i < points.length; i++) {
    min[i % 3] = Math.min(min[i % 3] as number, points[i] as number);
    max[i % 3] = Math.max(max[i % 3] as number, points[i] as number);
  }
  return { min: min.map(Math.fround), max: max.map(Math.fround) };
}

/** Направления по четыре байта на вершину, последний байт пустой. */
function packNormals(normals: ArrayLike<number>): Int8Array {
  const count = normals.length / 3;
  const packed = new Int8Array(count * 4);
  for (let vertex = 0; vertex < count; vertex++) {
    for (let axis = 0; axis < 3; axis++) {
      packed[vertex * 4 + axis] = Math.round(
        (normals[vertex * 3 + axis] as number) * Whole.signedByte,
      );
    }
  }
  return packed;
}

/** Приметы окраса: двенадцать чисел вершины лежат в трёх четвёрках. */
function addMarks(data: FileData, marks: ArrayLike<number>) {
  const fourOf = (first: number) =>
    Array.from(
      { length: marks.length / 3 },
      (_, i) => marks[(i >> 2) * 12 + first + (i % 4)] as number,
    );
  const names = ["_MARKS_A", "_MARKS_B", "_MARKS_C"];
  return Object.fromEntries(
    names.map((name, index) => [
      name,
      data.addNumbers(toBytes(fourOf(index * 4)), "VEC4", { normalized: true }, vertexView),
    ]),
  );
}

function addAttributes(data: FileData, part: BoundPart) {
  const shortView = { ...vertexView, byteStride: 4 };
  const shares = { normalized: true } as const;
  const uv = Uint16Array.from(part.uv, (value) => Math.round(limitToUnit(value) * Whole.short));
  return {
    POSITION: data.addNumbers(
      Float32Array.from(part.points),
      "VEC3",
      boundsOf(part.points, 9),
      vertexView,
    ),
    NORMAL: data.addNumbers(packNormals(part.normals), "VEC3", shares, shortView),
    TEXCOORD_0: data.addNumbers(uv, "VEC2", shares, shortView),
    JOINTS_0: data.addNumbers(part.boneNumbers, "VEC4", {}, vertexView),
    WEIGHTS_0: data.addNumbers(part.boneShares, "VEC4", shares, vertexView),
    ...(part.colors && {
      COLOR_0: data.addNumbers(toBytes(part.colors), "VEC4", shares, vertexView),
    }),
    ...(part.marks && addMarks(data, part.marks)),
  };
}

/** Вторая форма части: насколько сдвинуты вершины и их направления. */
function addSecondForm(data: FileData, { pointShifts, normalShifts }: BoundPart) {
  if (!pointShifts || !normalShifts) return undefined;
  const addShift = (shift: ArrayLike<number>) => {
    const numbers = Float32Array.from(shift);
    return data.addNumbers(numbers, "VEC3", boundsOf(numbers, 0), vertexView);
  };
  return { POSITION: addShift(pointShifts), NORMAL: addShift(normalShifts) };
}

function addMesh(data: FileData, part: BoundPart) {
  const attributes = addAttributes(data, part);
  const form = addSecondForm(data, part);
  const Indices = part.points.length / 3 < shortIndexLimit ? Uint16Array : Uint32Array;
  const indices = data.addNumbers(
    Indices.from(part.triangles),
    "SCALAR",
    {},
    { target: Target.indices },
  );
  return {
    name: part.name,
    ...(form && { weights: [0] }),
    primitives: [
      { ...(form && { targets: [form] }), attributes, indices, material: part.material },
    ],
  };
}

/** Кости по порядку. Подъём кости касается и всего, что на ней держится. */
function describeBones(bones: Bone[]) {
  return bones.map(({ name, place: [x = 0, y = 0, z = 0], rotation, lift = 0 }, index) => {
    const children = bones.flatMap(({ parent }, child) => (parent === index ? [child] : []));
    return {
      name,
      translation: [x, y + lift, z],
      rotation,
      ...(children.length > 0 && { children }),
    };
  });
}

/** Записывает движения. Одинаковые ключи времени лежат в файле один раз. */
function addMotions(data: FileData, motions: Motion[], bones: Bone[]) {
  const times = new Map<string, number>();
  function addTime(time: ArrayLike<number>): number {
    const key = Array.from(time).join();
    const known = times.get(key);
    if (known !== undefined) return known;
    const min = [Math.fround(Math.min(...Array.from(time)))];
    const max = [Math.fround(Math.max(...Array.from(time)))];
    const added = data.addNumbers(Float32Array.from(time), "SCALAR", { min, max });
    times.set(key, added);
    return added;
  }
  function addValues({ path, values }: Track): number {
    if (path !== "rotation") return data.addNumbers(Float32Array.from(values), "VEC3");
    const turns = Int16Array.from(values, (value) => Math.round(value * Whole.signedShort));
    return data.addNumbers(turns, "VEC4", { normalized: true });
  }
  return motions.map(({ name, tracks }) => {
    const samplers = tracks.map((track) => ({
      input: addTime(track.times),
      output: addValues(track),
      interpolation: track.mode,
    }));
    const channels = tracks.map((track, sampler) => ({
      sampler,
      target: { node: bones.findIndex((bone) => bone.name === track.name), path: track.path },
    }));
    return { name, channels, samplers };
  });
}

/** Картинки повторяются не плиткой, а один раз, и вдали берутся уменьшенные копии. */
const pictureSampler = { magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 };

/** Записывает файл модели, который понимают Three.js, Blender и другие программы. */
export function writeModelFile(contents: ModelContents): Buffer {
  const { parts, bones, motions, materials, images, about } = contents;
  const data = createFileData();
  const inverse = Float32Array.from(restMatrices(bones).flatMap(invert));
  const inverseBindMatrices = data.addNumbers(inverse, "MAT4");
  const meshes = parts.map((part) => addMesh(data, part));
  const animations = addMotions(data, motions, bones);
  const pictures = images.map((image) => ({
    mimeType: "image/webp",
    bufferView: data.addBytes(image),
  }));
  const partNodes = parts.map(({ name }, mesh) => ({ name, mesh, skin: 0 }));
  const rig = { name: "Rig", children: [...parts.map((_, i) => bones.length + i), 0] };
  const nodes = [...describeBones(bones), ...partNodes, rig];
  const binary = data.join();
  const json = {
    // Имя программы осталось от макета. От него зависят байты файла, а по ним сверяли перенос.
    asset: { version: "2.0", generator: "gnomish-office tools/gnomes", extras: about },
    extensionsUsed: [...requiredExtensions, "KHR_materials_specular"],
    extensionsRequired: requiredExtensions,
    scene: 0,
    nodes,
    skins: [{ joints: bones.map((_, index) => index), skeleton: 0, inverseBindMatrices }],
    meshes,
    materials,
    textures: images.map((_, source) => ({
      sampler: 0,
      extensions: { [webpExtension]: { source } },
    })),
    samplers: [pictureSampler],
    ...(animations.length > 0 && { animations }),
    scenes: [{ nodes: [nodes.length - 1] }],
    images: pictures,
    bufferViews: data.views,
    accessors: data.accessors,
    buffers: [{ byteLength: binary.length }],
  };
  return joinGlb(json, binary);
}
