import type { Dirent } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { compareNames } from "../../shared/alphabet.ts";
import type { ValueOf } from "../../shared/named-values.ts";

/** Почему система не дала прочитать папку. */
export const FolderProblem = {
  notFound: "notFound",
  notAFolder: "notAFolder",
  noAccess: "noAccess",
} as const;
export type FolderProblem = ValueOf<typeof FolderProblem>;

const problemByCode: Record<string, FolderProblem> = {
  ENOENT: FolderProblem.notFound,
  ENOTDIR: FolderProblem.notAFolder,
  EACCES: FolderProblem.noAccess,
  EPERM: FolderProblem.noAccess,
};

/** Понятная причина отказа системы. Для остальных ошибок возвращает `undefined`. */
export function folderProblemOf(error: unknown): FolderProblem | undefined {
  if (!(error instanceof Error) || !("code" in error)) return undefined;
  return problemByCode[String(error.code)];
}

async function isFolder(path: string, entry: Dirent): Promise<boolean> {
  if (!entry.isSymbolicLink()) return entry.isDirectory();
  try {
    return (await stat(join(path, entry.name))).isDirectory();
  } catch (error) {
    // Ссылка может вести в никуда или туда, куда нельзя заглянуть. Такую папку всё равно не открыть.
    if (folderProblemOf(error)) return false;
    throw error;
  }
}

/** Имена папок внутри `path` по алфавиту, включая ссылки на папки. */
export async function readFolderNames(path: string): Promise<string[]> {
  const names: string[] = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (await isFolder(path, entry)) names.push(entry.name);
  }
  return names.sort(compareNames);
}
