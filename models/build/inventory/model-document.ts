import {
  type Accessor,
  type Animation,
  type Document,
  type Mesh,
  NodeIO,
  type Primitive,
  type Texture,
} from "@gltf-transform/core";
import {
  EXTMeshoptCompression,
  EXTTextureWebP,
  KHRMaterialsSpecular,
  KHRMeshQuantization,
} from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const extensions = [
  EXTMeshoptCompression,
  EXTTextureWebP,
  KHRMaterialsSpecular,
  KHRMeshQuantization,
];

/** Читает и пишет файлы моделей, сжатые и несжатые. */
export async function createModelFiles(): Promise<NodeIO> {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  return new NodeIO().registerExtensions(extensions).registerDependencies({
    "meshopt.decoder": MeshoptDecoder,
    "meshopt.encoder": MeshoptEncoder,
  });
}

const numbersOf = (accessor: Accessor | null) => accessor?.getArray() ?? new Uint8Array();

/** Данные с именами. Имя и вид чисел входят в отпечаток вместе с самими числами. */
export type NamedData = { name: string; data: NodeJS.ArrayBufferView };

function dataOf(name: string, accessor: Accessor | null): NamedData {
  const data = numbersOf(accessor);
  const scale = accessor?.getNormalized() ? "доли" : "числа";
  return { name: `${name} ${accessor?.getType()} ${data.constructor.name} ${scale}`, data };
}

const verticesOf = (primitive: Primitive): NamedData[] =>
  [primitive, ...primitive.listTargets()].flatMap((form, index) =>
    form
      .listSemantics()
      .toSorted()
      .map((name) => dataOf(`${index} ${name}`, form.getAttribute(name))),
  );

/** Начинает каждый треугольник с наименьшего номера. Порядок обхода вершин остаётся прежним. */
function startFromLowest(indices: ArrayLike<number>): Uint32Array {
  const turned = new Uint32Array(indices.length);
  for (let at = 0; at < indices.length; at += 3) {
    const corners = [indices[at], indices[at + 1], indices[at + 2]] as [number, number, number];
    const first = corners.indexOf(Math.min(...corners));
    for (let corner = 0; corner < 3; corner++) {
      turned[at + corner] = corners[(first + corner) % 3] as number;
    }
  }
  return turned;
}

/** Часть модели: данные вершин и треугольники. */
type PartData = { name: string; vertices: NamedData[]; triangles: Uint32Array };

function partOf(mesh: Mesh): PartData {
  const primitives = mesh.listPrimitives();
  return {
    name: mesh.getName(),
    vertices: primitives.flatMap(verticesOf),
    triangles: startFromLowest(
      primitives.flatMap((each) => Array.from(numbersOf(each.getIndices()) as Uint32Array)),
    ),
  };
}

type MotionData = { name: string; tracks: NamedData[] };

function motionOf(animation: Animation): MotionData {
  return {
    name: animation.getName(),
    tracks: animation.listChannels().flatMap((channel) => {
      const sampler = channel.getSampler();
      const target = `${channel.getTargetNode()?.getName()} ${channel.getTargetPath()}`;
      return [
        dataOf(`${target} ${sampler?.getInterpolation()} время`, sampler?.getInput() ?? null),
        dataOf(`${target} значения`, sampler?.getOutput() ?? null),
      ];
    }),
  };
}

type PictureData = { name: string; image: Uint8Array };

/** Картинки всех материалов. Картинка названа по материалу и назначению: `Gnome:color`. */
function picturesOf(document: Document): PictureData[] {
  return document
    .getRoot()
    .listMaterials()
    .flatMap((material) => {
      // Приметы окраса лежат на месте свечения, но сами не светятся: их сила равна нулю.
      const isGlowing = material.getEmissiveFactor().some((strength) => strength > 0);
      const uses: [string, Texture | null][] = [
        ["color", material.getBaseColorTexture()],
        ["normal", material.getNormalTexture()],
        ["surface", material.getMetallicRoughnessTexture()],
        [isGlowing ? "glow" : "marks", material.getEmissiveTexture()],
      ];
      return uses.flatMap(([use, texture]) => {
        const image = texture?.getImage();
        return image ? [{ name: `${material.getName()}:${use}`, image }] : [];
      });
    });
}

/** Что лежит в файле модели: части, движения и картинки. */
export type ModelData = { parts: PartData[]; motions: MotionData[]; pictures: PictureData[] };

export function readModelData(document: Document): ModelData {
  const root = document.getRoot();
  return {
    parts: root.listMeshes().map(partOf),
    motions: root.listAnimations().map(motionOf),
    pictures: picturesOf(document),
  };
}
