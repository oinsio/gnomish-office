/** Формат GLB: короткий заголовок, описание в JSON и двоичные данные. */
const signature = 0x46546c67;
const version = 2;
const jsonChunk = 0x4e4f534a;
const binaryChunk = 0x004e4942;
const headerBytes = 12;
const chunkHeaderBytes = 8;
/** Части файла начинаются с адреса, который делится на четыре. */
const alignment = 4;

export const bytesToAlign = (length: number) => (alignment - (length % alignment)) % alignment;

function chunkHeader(length: number, kind: number): Buffer {
  const header = Buffer.alloc(chunkHeaderBytes);
  header.writeUInt32LE(length, 0);
  header.writeUInt32LE(kind, alignment);
  return header;
}

/** Складывает описание и данные в один файл. */
export function joinGlb(json: unknown, binary: Buffer): Buffer {
  const text = Buffer.from(JSON.stringify(json));
  const description = Buffer.concat([text, Buffer.alloc(bytesToAlign(text.length), " ")]);
  const header = Buffer.alloc(headerBytes);
  header.writeUInt32LE(signature, 0);
  header.writeUInt32LE(version, 4);
  const total = headerBytes + 2 * chunkHeaderBytes + description.length + binary.length;
  header.writeUInt32LE(total, 8);
  return Buffer.concat([
    header,
    chunkHeader(description.length, jsonChunk),
    description,
    chunkHeader(binary.length, binaryChunk),
    binary,
  ]);
}

/** Разбирает файл на описание и данные. */
export function splitGlb(file: Buffer): { json: unknown; binary: Buffer } {
  const start = headerBytes + chunkHeaderBytes;
  const end = start + file.readUInt32LE(headerBytes);
  return {
    json: JSON.parse(file.subarray(start, end).toString("utf8")),
    binary: file.subarray(end + chunkHeaderBytes),
  };
}
