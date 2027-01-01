import { createHash } from "node:crypto";

/** Короткая строка, которая меняется, если в содержимом изменился хотя бы один байт. */
export type Fingerprint = string;

type Content = string | NodeJS.ArrayBufferView;

/**
 * Отпечаток нескольких кусков подряд. Перед каждым стоит его длина, поэтому куски «аб», «в» и
 * «а», «бв» дают разные отпечатки.
 */
export function takeFingerprint(...contents: Content[]): Fingerprint {
  const hash = createHash("sha256");
  for (const content of contents) {
    const size = typeof content === "string" ? Buffer.byteLength(content) : content.byteLength;
    hash.update(`${size}:`).update(content);
  }
  return hash.digest("hex");
}
