import { constants } from "node:fs";
import { access, stat } from "node:fs/promises";
import { ExecutablePresence } from "../contract.ts";
import { FolderProblem, folderProblemOf } from "../folder-reading/folder-names.ts";

// Requirement: observation/factory-executable / Найден ли исполняемый файл
/** Лежит ли по пути файл, который система разрешает запускать. */
export async function checkExecutable(path: string): Promise<ExecutablePresence> {
  try {
    if (!(await stat(path)).isFile()) return ExecutablePresence.missing;
    await access(path, constants.X_OK);
    return ExecutablePresence.found;
  } catch (error) {
    return folderProblemOf(error) === FolderProblem.noAccess
      ? ExecutablePresence.notRunnable
      : ExecutablePresence.missing;
  }
}
