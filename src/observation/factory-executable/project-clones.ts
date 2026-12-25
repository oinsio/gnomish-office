import { readFile } from "node:fs/promises";
import { parse } from "yaml";
import { z } from "zod";

const projectFileSchema = z.object({ clones: z.record(z.string(), z.string()) });

/** Пути клонов, зарегистрированных у проекта. Чего прочитать нельзя, того для приложения нет. */
export async function readProjectClones(projectFile: string): Promise<string[]> {
  try {
    const content = parse(await readFile(projectFile, "utf8"), { logLevel: "silent" });
    return Object.values(projectFileSchema.parse(content).clones);
  } catch {
    // Файла нет, его нельзя прочитать, в нём не YAML или в нём нет клонов. Итог во всех случаях один.
    return [];
  }
}
