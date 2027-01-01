import { globSync, readFileSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import playwright from "@playwright/test/package.json" with { type: "json" };
import { type Fingerprint, takeFingerprint } from "./fingerprint.ts";

/** Браузер, который сжимает картинки, приходит вместе с этой библиотекой. */
const pictureBrowserVersion = playwright.version;

const isTest = (path: string) => path.endsWith(".test.ts");
/** Такие файлы создаёт операционная система, например `.DS_Store`. */
const isHidden = (path: string) => basename(path).startsWith(".");

/** Файлы папок, от которых зависит вид моделей, по порядку имён. */
const findFiles = (folders: string[]): string[] =>
  folders
    .flatMap((folder) =>
      globSync("**/*", { cwd: folder, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name)),
    )
    .filter((path) => !isTest(path) && !isHidden(path));

/**
 * Отпечаток всего, из чего собраны модели. Он один на все модели, потому что общий код влияет на
 * каждую.
 */
export function fingerprintDescriptions(
  root: string,
  folders: string[],
  browserVersion = pictureBrowserVersion,
): Fingerprint {
  const nameOf = (path: string) => relative(root, path).split(sep).join("/");
  const contents = findFiles(folders)
    .map((path) => ({ name: nameOf(path), path }))
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap(({ name, path }) => [name, readFileSync(path)]);
  return takeFingerprint(browserVersion, ...contents);
}
