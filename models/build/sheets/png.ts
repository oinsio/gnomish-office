import { crc32, deflateSync } from "node:zlib";
import type { Picture } from "../model-description.ts";

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
/** Как назвать вид картинки: три канала без прозрачности или четыре с ней. */
const colorTypes = { 3: 2, 4: 6 } as const;
const bitsPerChannel = 8;
/** Картинка живёт только до сжатия браузером, поэтому быстрота важнее размера. */
const fastest = { level: 1 };

function chunk(type: string, content: Buffer): Buffer {
  const named = Buffer.concat([Buffer.from(type), content]);
  const length = Buffer.alloc(4);
  const checksum = Buffer.alloc(4);
  length.writeUInt32BE(content.length);
  checksum.writeUInt32BE(crc32(named));
  return Buffer.concat([length, named, checksum]);
}

/** Записывает точки в формате PNG. Он ничего не теряет, и его читает браузер. */
export function encodePng({ color, width, height, channels }: Omit<Picture, "quality">): Buffer {
  const row = width * channels;
  // Перед каждой строкой стоит байт с номером фильтра. Ноль значит, что фильтра нет.
  const rows = Buffer.alloc((row + 1) * height);
  for (let y = 0; y < height; y++)
    rows.set(color.subarray(y * row, (y + 1) * row), y * (row + 1) + 1);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = bitsPerChannel;
  header[9] = colorTypes[channels];
  return Buffer.concat([
    signature,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, fastest)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
