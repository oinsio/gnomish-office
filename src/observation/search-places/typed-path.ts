import { constants } from "node:fs";
import { access, stat } from "node:fs/promises";
import { PlaceRefusal } from "../contract.ts";
import { projectsFolderName } from "../folder-reading/factory-home-layout.ts";
import { folderProblemOf, readFolderNames } from "../folder-reading/folder-names.ts";

// Requirement: observation/search-places / Отказ принять путь
/** Почему папка не годится как место поиска. Если годится, возвращает `undefined`. */
export async function findPlaceRefusal(path: string): Promise<PlaceRefusal | undefined> {
  try {
    if (!(await stat(path)).isDirectory()) return PlaceRefusal.notAFolder;
    await access(path, constants.R_OK | constants.X_OK);
    const hasProjects = (await readFolderNames(path)).includes(projectsFolderName);
    return hasProjects ? undefined : PlaceRefusal.noProjects;
  } catch (error) {
    const problem = folderProblemOf(error);
    if (problem) return problem;
    throw error;
  }
}
