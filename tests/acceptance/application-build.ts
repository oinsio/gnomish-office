import { execFileSync } from "node:child_process";
import { cpSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createTemporaryFolder } from "../fixtures/temporary-folder.ts";
import type { SourceEdit } from "./model-set-files.ts";

/** Чем приложение в сценарии отличается от нынешнего. */
export type SourceChanges = {
  /** Файлы языков: имя файла и содержимое. */
  locales: Map<string, unknown>;
  /** Правки папок наборов моделей. */
  edits: SourceEdit[];
};

export const isChanged = ({ locales, edits }: SourceChanges) => locales.size + edits.length > 0;

const parts = ["bin", "src", "models/built", "tests/fixtures", "package.json", "tsconfig.json"];
const configs = ["vite.config.ts", "vite.server.config.ts", "vitest.config.ts"];

/** Копия исходного кода, в которую внесены только эти правки. */
export function copyWithChanges({ locales, edits }: SourceChanges) {
  const { path: root, remove } = createTemporaryFolder();
  for (const part of [...parts, ...configs]) cpSync(part, join(root, part), { recursive: true });
  symlinkSync(resolve("node_modules"), join(root, "node_modules"));
  for (const [name, content] of locales) {
    writeFileSync(join(root, "src/ui/locales", name), JSON.stringify(content));
  }
  for (const edit of edits) edit(root);
  return { root, remove };
}

/** Собирает изменённое приложение, как это сделал бы человек, добавивший файл или папку. */
export function buildWithChanges(changes: SourceChanges) {
  const copy = copyWithChanges(changes);
  const vite = join(copy.root, "node_modules/.bin/vite");
  const settings = { cwd: copy.root, stdio: "pipe" } as const;
  execFileSync(vite, ["build"], settings);
  execFileSync(vite, ["build", "--config", "vite.server.config.ts"], settings);
  return copy;
}
