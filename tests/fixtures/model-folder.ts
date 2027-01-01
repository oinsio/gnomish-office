import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { onTestFinished } from "vitest";
import { createTemporaryFolder } from "./temporary-folder.ts";
import { writeFiles } from "./write-files.ts";

/** Временная папка моделей. Исчезает, когда тест закончен. */
export function createModelFolder(files: Record<string, string> = {}) {
  const { path: root, remove } = createTemporaryFolder();
  onTestFinished(remove);

  const write = (added: Record<string, string>) => writeFiles(root, Object.entries(added));
  /** Имена и содержимое файлов папки. Если её нет, пусто. */
  const contentsOf = (folder: string): Record<string, string> =>
    existsSync(join(root, folder))
      ? Object.fromEntries(
          readdirSync(join(root, folder))
            .sort()
            .map((file) => [file, readFileSync(join(root, folder, file), "base64")]),
        )
      : {};

  write(files);
  return { root, write, contentsOf };
}
