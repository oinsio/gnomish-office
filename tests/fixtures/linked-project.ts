import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";

const sample = "tests/fixtures/linked-project";

/** Файлы проекта: путь от его корня и текст. */
export type ProjectFiles = Map<string, string>;

/** Код, в котором помечены требования обеих возможностей образца. */
const markedCode = [
  ["src/bell.ts", "// Requirement: app/bell / Звонок о готовой задаче\n"],
  ["src/launch-app.ts", "// Requirement: app/launch / Запуск одной командой\n"],
] as const;

/** Маленький проект, в котором верны все связи. Каждый вызов даёт новую копию. */
export function linkedProjectFiles(): ProjectFiles {
  const paths = readdirSync(sample, { recursive: true, encoding: "utf8" });
  const documents = paths
    .filter((path) => extname(path) !== "")
    .map((path) => [path, readFileSync(join(sample, path), "utf8")] as const);
  return new Map([...documents, ...markedCode]);
}

/** Меняет файл проекта. Правка, которая ничего не поменяла, останавливает тест. */
export function editFile(
  files: ProjectFiles,
  path: string,
  change: (text: string) => string,
): void {
  const before = files.get(path);
  if (before === undefined) throw new Error(`В образце нет файла ${path}`);
  const after = change(before);
  if (after === before) throw new Error(`Правка не изменила ${path}`);
  files.set(path, after);
}
