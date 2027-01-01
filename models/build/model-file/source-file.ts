import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { splitGlb } from "./glb-container.ts";

type SourceNode = {
  name: string;
  translation?: number[];
  rotation?: number[];
  children?: number[];
};
type SourceAccessor = {
  bufferView: number;
  byteOffset?: number;
  componentType: keyof typeof numberKinds;
  count: number;
  normalized?: boolean;
  type: keyof typeof widths;
};
type SourceMotion = {
  name: string;
  channels: { sampler: number; target: { node: number; path: string } }[];
  samplers: { input: number; output: number; interpolation?: string }[];
};

/** Файл со взятыми со стороны скелетом и движениями. */
export type SourceFile = {
  json: {
    nodes: SourceNode[];
    animations: SourceMotion[];
    accessors: SourceAccessor[];
    bufferViews: { byteOffset?: number; byteStride?: number }[];
  };
  binary: Buffer;
};

const widths = { SCALAR: 1, VEC3: 3, VEC4: 4 };

/** Виды чисел в формате glTF и на что делить целое число, чтобы получить долю. */
const numberKinds = {
  5120: { Numbers: Int8Array, whole: 127 },
  5121: { Numbers: Uint8Array, whole: 255 },
  5122: { Numbers: Int16Array, whole: 32767 },
  5123: { Numbers: Uint16Array, whole: 65535 },
  5126: { Numbers: Float32Array, whole: 1 },
};

export function readSourceFile(path: string): SourceFile {
  if (!existsSync(path)) throw new Error(`нет файла ${basename(path)}`);
  return splitGlb(readFileSync(path)) as SourceFile;
}

/** Числа, на которые указывает описание номер `index`. Целые доли переводит в дробные. */
export function readNumbers({ json, binary }: SourceFile, index: number): Float32Array {
  const accessor = json.accessors[index] as SourceAccessor;
  const view = json.bufferViews[accessor.bufferView] as SourceFile["json"]["bufferViews"][number];
  const { Numbers, whole } = numberKinds[accessor.componentType];
  const width = widths[accessor.type];
  const stride = view.byteStride || width * Numbers.BYTES_PER_ELEMENT;
  const start = binary.byteOffset + (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const divisor = accessor.normalized ? whole : 1;
  const values = new Float32Array(accessor.count * width);
  for (let element = 0; element < accessor.count; element++) {
    const at = start + element * stride;
    // Копия нужна потому, что данные могут начинаться с адреса, который не делится на размер числа.
    const bytes = binary.buffer.slice(at, at + width * Numbers.BYTES_PER_ELEMENT);
    new Numbers(bytes as ArrayBuffer).forEach((value, column) => {
      values[element * width + column] = value / divisor;
    });
  }
  return values;
}
