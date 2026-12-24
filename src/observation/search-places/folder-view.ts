import { realpath } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { FolderOutcome, FolderRefusal, type FolderView } from "../contract.ts";
import { late } from "../folder-reading/deadline.ts";
import { folderProblemOf, readFolderNames } from "../folder-reading/folder-names.ts";
import { limitReading } from "../folder-reading/limited-reading.ts";

const secretsFolderName = "secrets";

const refuse = (reason: FolderRefusal): FolderView => ({ outcome: FolderOutcome.refused, reason });

// На macOS папки `secrets` и `SECRETS` одно и то же, поэтому размер букв не важен.
const isSecret = (name: string) => name.toLowerCase() === secretsFolderName;
const leadsToSecrets = (path: string) => path.split(sep).some(isSecret);

// Requirement: observation/search-places / Папки с ключами доступа
/** Папки внутри `path`. Файлы и папки с ключами доступа не называются. */
export async function openFolder(path: string): Promise<FolderView> {
  const fullPath = resolve(path);
  if (leadsToSecrets(fullPath)) return refuse(FolderRefusal.secrets);
  try {
    if (leadsToSecrets(await realpath(fullPath))) return refuse(FolderRefusal.secrets);
    const names = (await readFolderNames(fullPath)).filter((name) => !isSecret(name));
    const parent = dirname(fullPath);
    return {
      outcome: FolderOutcome.opened,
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

// Requirement: observation/search-places / Папка не отвечает
/** Открывает папки для выбора и не ждёт зависший диск. */
export function createFolderOpening() {
  const open = limitReading(openFolder);
  return async (path: string): Promise<FolderView> => {
    const view = await open(path);
    return view === late ? refuse(FolderRefusal.notResponding) : view;
  };
}
