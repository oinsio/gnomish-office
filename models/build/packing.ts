import type { NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression } from "@gltf-transform/extensions";
import { BuildFailure } from "./build-failure.ts";
import {
  createModelFiles,
  type ModelData,
  type NamedData,
  readModelData,
} from "./inventory/model-document.ts";

/** Сжимает файл модели. */
export type Compress = (file: Uint8Array, files: NodeIO) => Promise<Uint8Array>;

/**
 * Сжимает данные без округления и без перестановки треугольников. Округлённые координаты сдвинули
 * бы вершины, а порядок треугольников виден на прозрачных стёклах и волосах.
 */
export const compressWithoutLoss: Compress = async (file, files) => {
  const document = await files.readBinary(file);
  document
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  return files.writeBinary(document);
};

const sameBytes = (a: NodeJS.ArrayBufferView, b: NodeJS.ArrayBufferView) =>
  Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(
    Buffer.from(b.buffer, b.byteOffset, b.byteLength),
  );

const sameData = (a: NamedData[], b: NamedData[]) =>
  a.length === b.length &&
  a.every(({ name, data }, index) => name === b[index]?.name && sameBytes(data, b[index].data));

/** Ищет пары по имени и называет те, что отличаются или пропали. */
function findSpoiled<T extends { name: string }>(
  before: T[],
  after: T[],
  isSame: (a: T, b: T) => boolean,
): string[] {
  const found = new Map(after.map((each) => [each.name, each]));
  return before.flatMap((each) => {
    const other = found.get(each.name);
    return other && isSame(each, other) ? [] : [each.name];
  });
}

/** Называет всё, что сжатие изменило. */
function findDamage(before: ModelData, after: ModelData): string[] {
  const vertices = findSpoiled(before.parts, after.parts, (a, b) =>
    sameData(a.vertices, b.vertices),
  );
  const triangles = findSpoiled(before.parts, after.parts, (a, b) =>
    sameBytes(a.triangles, b.triangles),
  );
  const motions = findSpoiled(before.motions, after.motions, (a, b) =>
    sameData(a.tracks, b.tracks),
  );
  const pictures = findSpoiled(before.pictures, after.pictures, (a, b) =>
    sameBytes(a.image, b.image),
  );
  return [
    ...vertices.map((name) => `вершины части ${name}`),
    ...triangles.map((name) => `треугольники части ${name}`),
    ...motions.map((name) => `движение ${name}`),
    ...pictures.map((name) => `картинку ${name}`),
  ];
}

/** Сжатый файл модели и то, что в нём лежит. */
export type PackedModel = { file: Uint8Array; data: ModelData };

/** Сжимает модель, распаковывает и сверяет с несжатой. */
// Requirement: models/lossless-packing / Сборка проверяет сжатие
export async function packModel(
  model: string,
  raw: Uint8Array,
  compress: Compress = compressWithoutLoss,
): Promise<PackedModel> {
  const files = await createModelFiles();
  const data = readModelData(await files.readBinary(raw));
  const file = await compress(raw, files);
  const damage = findDamage(data, readModelData(await files.readBinary(file)));
  if (damage.length > 0) {
    throw new BuildFailure(
      `Модель ${model}: сжатие изменило ${damage.join(", ")}. Файл не записан`,
    );
  }
  return { file, data };
}
