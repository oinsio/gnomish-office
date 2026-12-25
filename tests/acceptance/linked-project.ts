import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { editFile, linkedProjectFiles } from "../fixtures/linked-project.ts";
import { createTemporaryFolder } from "../fixtures/temporary-folder.ts";
import { createLinkChecks } from "./link-checks.ts";

export const changeFile = (change: string, file: string) => `openspec/changes/${change}/${file}`;
export const changeSpec = (change: string, capability: string) =>
  changeFile(change, `specs/${capability}/spec.md`);
export const readySpec = (capability: string) => `openspec/specs/${capability}/spec.md`;

/**
 * Временный проект, на котором запускается проверка связей. Сначала тест описывает файлы через
 * `files`, `edit` и `forbidReading`, потом запускает проверку через `checks`.
 */
export function createLinkedProject() {
  const folder = createTemporaryFolder();
  const files = linkedProjectFiles();
  const forbidden: string[] = [];

  function writeToDisk() {
    for (const [path, text] of files) {
      mkdirSync(dirname(join(folder.path, path)), { recursive: true });
      writeFileSync(join(folder.path, path), text);
    }
    for (const path of forbidden) chmodSync(join(folder.path, path), 0o000);
  }

  return {
    files,
    edit: (path: string, change: (text: string) => string) => editFile(files, path, change),
    forbidReading: (path: string) => forbidden.push(path),
    checks: createLinkChecks(folder.path, writeToDisk),
    remove: folder.remove,
  };
}

export type LinkedProject = ReturnType<typeof createLinkedProject>;
