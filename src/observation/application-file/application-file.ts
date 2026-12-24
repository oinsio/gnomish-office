import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { z } from "zod";
import { FolderProblem, folderProblemOf } from "../folder-reading/folder-names.ts";
import { parseJson } from "../folder-reading/json-text.ts";

/** Файл, в котором приложение хранит выбор человека. Без файла действует содержимое `empty`. */
export function createApplicationFile<Content>(
  file: string,
  schema: z.ZodType<Content>,
  empty: Content,
) {
  return {
    /** Если файл испорчен или не читается, возвращает `undefined`. */
    async read(): Promise<Content | undefined> {
      let text: string;
      try {
        text = await readFile(file, "utf8");
      } catch (error) {
        return folderProblemOf(error) === FolderProblem.notFound ? empty : undefined;
      }
      return schema.safeParse(parseJson(text)).data;
    },
    /** Заменяет файл целиком, поэтому обрыв записи не портит прежнее содержимое. */
    async write(content: Content): Promise<void> {
      const temporaryFile = `${file}.${process.pid}.tmp`;
      await mkdir(dirname(file), { recursive: true });
      try {
        await writeFile(temporaryFile, `${JSON.stringify(content, null, 2)}\n`);
        await rename(temporaryFile, file);
      } finally {
        await rm(temporaryFile, { force: true });
      }
    },
  };
}
