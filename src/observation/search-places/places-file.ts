import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";
import { FolderProblem, folderProblemOf } from "../folder-reading/folder-names.ts";

const formatVersion = 1;

const placesFileSchema = z.object({
  version: z.literal(formatVersion),
  places: z.array(z.string()),
});

/** Добавленные места из файла. Если файл испорчен или не читается, возвращает `undefined`. */
export async function readPlacesFile(file: string): Promise<string[] | undefined> {
  let content: string;
  try {
    content = await readFile(file, "utf8");
  } catch (error) {
    return folderProblemOf(error) === FolderProblem.notFound ? [] : undefined;
  }
  try {
    return placesFileSchema.parse(JSON.parse(content)).places;
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof z.ZodError) return undefined;
    throw error;
  }
}

/** Заменяет файл целиком, поэтому обрыв записи не портит прежний список. */
export async function writePlacesFile(file: string, places: readonly string[]): Promise<void> {
  const temporaryFile = `${file}.${process.pid}.tmp`;
  await mkdir(dirname(file), { recursive: true });
  try {
    await writeFile(
      temporaryFile,
      `${JSON.stringify({ version: formatVersion, places }, null, 2)}\n`,
    );
    await rename(temporaryFile, file);
  } finally {
    await rm(temporaryFile, { force: true });
  }
}
