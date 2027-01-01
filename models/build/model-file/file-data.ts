import { bytesToAlign } from "./glb-container.ts";

type Numbers = Float32Array | Uint32Array | Uint16Array | Uint8Array | Int8Array | Int16Array;

/** Числа, которыми формат glTF называет виды данных. */
const componentTypes = new Map<unknown, number>([
  [Int8Array, 5120],
  [Uint8Array, 5121],
  [Int16Array, 5122],
  [Uint16Array, 5123],
  [Uint32Array, 5125],
  [Float32Array, 5126],
]);

const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
type ElementKind = keyof typeof widths;

/** Для чего видеокарта возьмёт данные: вершины или номера вершин. */
export const Target = { vertices: 34962, indices: 34963 } as const;

/** Дополнения к описанию данных: границы, перевод целых чисел в доли. */
type AccessorExtras = { normalized?: true; min?: number[]; max?: number[] };
type ViewExtras = { target?: number; byteStride?: number };

const bytesOf = (numbers: Numbers) =>
  Buffer.from(numbers.buffer, numbers.byteOffset, numbers.byteLength);

/** Двоичные данные файла модели и их описание. Данные ложатся в файл в порядке вызовов. */
export function createFileData() {
  const views: object[] = [];
  const accessors: object[] = [];
  const chunks: Buffer[] = [];
  let length = 0;

  function append(chunk: Buffer) {
    chunks.push(chunk);
    length += chunk.length;
  }

  /** Кладёт байты как есть и отдаёт номер куска данных. */
  function addBytes(bytes: Buffer, extras: ViewExtras = {}): number {
    const gap = bytesToAlign(length);
    if (gap) append(Buffer.alloc(gap));
    views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...extras });
    append(bytes);
    return views.length - 1;
  }

  /** Кладёт числа и отдаёт номер их описания. */
  function addNumbers(
    numbers: Numbers,
    type: ElementKind,
    extras: AccessorExtras = {},
    view: ViewExtras = {},
  ): number {
    // Направления записаны по четыре байта, хотя чисел в них три: четвёртый байт пустой.
    const step = view.byteStride ? view.byteStride / numbers.BYTES_PER_ELEMENT : widths[type];
    accessors.push({
      bufferView: addBytes(bytesOf(numbers), view),
      componentType: componentTypes.get(numbers.constructor),
      count: numbers.length / step,
      type,
      ...extras,
    });
    return accessors.length - 1;
  }

  const join = () => Buffer.concat([...chunks, Buffer.alloc(bytesToAlign(length))]);

  return { addBytes, addNumbers, join, views, accessors };
}

export type FileData = ReturnType<typeof createFileData>;
