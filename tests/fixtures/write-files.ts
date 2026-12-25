import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** Раскладывает тексты по путям внутри папки `folder` и создаёт недостающие папки. */
export function writeFiles(folder: string, files: Iterable<readonly [path: string, text: string]>) {
  for (const [path, text] of files) {
    const file = join(folder, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}
