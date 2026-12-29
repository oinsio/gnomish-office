import { readFileSync } from "node:fs";
import { build } from "vite";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Built = { output: { map?: { sources: string[] } | null }[] };

/** Имя библиотеки, которой принадлежит файл. У файлов самого приложения его нет. */
const libraryOf = (source: string) => source.match(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1];

/** Библиотеки, код которых попал в сборку. Их называет карта исходного кода. */
async function findBundledLibraries(configFile: string): Promise<string[]> {
  const built = (await build({
    configFile,
    logLevel: "silent",
    build: { write: false, sourcemap: true },
  })) as unknown as Built | Built[];
  const sources = [built]
    .flat()
    .flatMap(({ output }) => output.flatMap(({ map }) => map?.sources ?? []));
  return [...new Set(sources.flatMap((source) => libraryOf(source) ?? []))].sort();
}

// Без этого Vite собрал бы отладочную страницу, а в ней есть библиотеки, которых человек не получает.
beforeEach(() => vi.stubEnv("NODE_ENV", "production"));
afterEach(() => vi.unstubAllEnvs());

const listedLibraries = (file: string) =>
  [...readFileSync(file, "utf8").matchAll(/^## (\S+)/gm)].map(([, name]) => name).sort();

test.each([
  ["страницы", "vite.config.ts", "dist/page/licenses.md", "react-dom"],
  ["сервера", "vite.server.config.ts", "dist/server/licenses.md", "zod"],
])("В сборке %s лежат лицензии всех её библиотек", async (_part, config, file, knownLibrary) => {
  const bundled = await findBundledLibraries(config);
  expect(bundled).toContain(knownLibrary);
  expect(listedLibraries(file)).toEqual(bundled);
});

test("В пакете лежит лицензия приложения", () => {
  expect(readFileSync("LICENSE", "utf8")).toContain("Apache License");
});
