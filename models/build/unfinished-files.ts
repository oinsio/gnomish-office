import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export type WriteFile = (path: string, content: string | Uint8Array) => void;

/**
 * Временная папка сборки. Файлы лежат в ней, пока не готовы все, и только потом занимают свои места.
 * Поэтому отказ посреди сборки не трогает готовое.
 */
export function createUnfinishedFiles(folder: string, writeFile: WriteFile = writeFileSync) {
  const waiting: { from: string; to: string }[] = [];

  /** Убирает то, что осталось от прошлой прерванной сборки. */
  function start() {
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
  }
  function write(to: string, content: string | Uint8Array) {
    const from = join(folder, basename(to));
    writeFile(from, content);
    waiting.push({ from, to });
  }
  /** Ставит файлы на места в том порядке, в котором их записали. */
  function putInPlace() {
    for (const { from, to } of waiting) {
      mkdirSync(dirname(to), { recursive: true });
      renameSync(from, to);
    }
  }
  const remove = () => rmSync(folder, { recursive: true, force: true });

  return { start, write, putInPlace, remove };
}
