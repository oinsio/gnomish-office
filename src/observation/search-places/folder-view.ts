import { realpath } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { FolderRefusal, FolderView } from "../contract.ts";
import { folderProblemOf, readFolderNames } from "../folder-reading/folder-names.ts";

const refuse = (reason: FolderRefusal): FolderView => ({ outcome: "refused", reason });

// На macOS папки `secrets` и `SECRETS` одно и то же, поэтому размер букв не важен.
const isSecret = (name: string) => name.toLowerCase() === "secrets";
const leadsToSecrets = (path: string) => path.split(sep).some(isSecret);

// Requirement: observation/search-places / Папки с ключами доступа
/** Папки внутри `path`. Файлы и папки с ключами доступа не называются. */
export async function openFolder(path: string): Promise<FolderView> {
  const fullPath = resolve(path);
  if (leadsToSecrets(fullPath)) return refuse("secrets");
  try {
    if (leadsToSecrets(await realpath(fullPath))) return refuse("secrets");
    const names = (await readFolderNames(fullPath)).filter((name) => !isSecret(name));
    const parent = dirname(fullPath);
    return {
      outcome: "opened",
      path: fullPath,
      parent: parent === fullPath ? null : parent,
      folders: names.map((name) => ({ name, path: join(fullPath, name) })),
    };
  } catch (error) {
    const problem = folderProblemOf(error);
    if (problem) return refuse(problem);
    throw error;
  }
}
