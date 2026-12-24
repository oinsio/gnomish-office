import { execFileSync } from "node:child_process";
import { cpSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createTemporaryFolder } from "../fixtures/temporary-folder.ts";

const parts = ["bin", "src", "tests/fixtures", "package.json", "tsconfig.json"];
const configs = ["vite.config.ts", "vite.server.config.ts", "vitest.config.ts"];

/** Копия исходного кода, в которой добавлены или заменены только файлы языков. */
export function copyWithLocales(locales: ReadonlyMap<string, unknown>) {
  const { path: root, remove } = createTemporaryFolder();
  for (const part of [...parts, ...configs]) cpSync(part, join(root, part), { recursive: true });
  symlinkSync(resolve("node_modules"), join(root, "node_modules"));
  for (const [name, content] of locales) {
    writeFileSync(join(root, "src/ui/locales", name), JSON.stringify(content));
  }
  return { root, remove };
}

/** Собирает приложение с другим набором языков, как это сделал бы человек, добавивший файл. */
export function buildWithLocales(locales: ReadonlyMap<string, unknown>) {
  const copy = copyWithLocales(locales);
  const vite = join(copy.root, "node_modules/.bin/vite");
  const settings = { cwd: copy.root, stdio: "pipe" } as const;
  execFileSync(vite, ["build"], settings);
  execFileSync(vite, ["build", "--config", "vite.server.config.ts"], settings);
  return copy;
}
