import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { editFile, type ProjectFiles } from "./linked-project.ts";

const settings = [".gitignore", ".dependency-cruiser.js", "package.json", "tsconfig.json"];
const emptyCode = "export {};\n";

/** Настройки пробный проект берёт у нашего, поэтому проверки работают в нём так же. */
const initialFiles = (): ProjectFiles =>
  new Map([
    ...settings.map((path) => [path, readFileSync(path, "utf8")] as const),
    ["tools/texts/write-text-types.ts", emptyCode],
  ]);

/** Адрес, по которому файл `path` импортирует файл `imported`. Например, `../shared/sound.ts`. */
function importAddress(path: string, imported: string) {
  const address = relative(dirname(path), imported);
  return address.startsWith(".") ? address : `./${address}`;
}

/** Файлы маленького проекта до правки агента. */
export function createCheckedFiles() {
  const files = initialFiles();

  /** Файл, о котором ещё не говорили, получает самое простое верное содержимое. */
  function add(path: string) {
    if (files.has(path)) return;
    files.set(path, path.endsWith(".json") ? "{}\n" : emptyCode);
  }

  function put(path: string, text: string) {
    files.set(path, text);
  }

  /** Помечает в файле требование возможности. */
  function mark(capability: string, path: string) {
    add(path);
    const comment = `// Requirement: ${capability} / Требование\n`;
    editFile(files, path, (text) => comment + text);
  }

  /** Файл `path` берёт файл `imported`. */
  function connect(path: string, imported: string) {
    add(path);
    add(imported);
    const importLine = `import "${importAddress(path, imported)}";\n`;
    editFile(files, path, (text) => importLine + text);
  }

  function writeTo(root: string) {
    for (const [path, text] of files) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
  }

  const has = (path: string) => files.has(path);
  const textOf = (path: string) => files.get(path);

  return { add, put, mark, connect, has, textOf, writeTo };
}

export type CheckedFiles = ReturnType<typeof createCheckedFiles>;
