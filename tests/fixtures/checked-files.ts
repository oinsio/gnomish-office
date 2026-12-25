import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { editFile, type ProjectFiles } from "./linked-project.ts";

const settings = [".gitignore", ".dependency-cruiser.js", "package.json", "tsconfig.json"];
const emptyCode = "export {};\n";

const describeScenario = (name: string) =>
  `#### Scenario: ${name}\n- **WHEN** проходит минута\n- **THEN** ничего не меняется\n`;

const describeCapability = (scenarios: readonly string[]) =>
  `# Возможность\n\n### Requirement: Требование\nТекст.\n\n${scenarios.map(describeScenario).join("\n")}`;

const readySpec = (capability: string) => `openspec/specs/${capability}/spec.md`;

/** Файлы маленького проекта до правки агента: возможности, код с пометками требований и импорты. */
export function createCheckedFiles() {
  const files: ProjectFiles = new Map([["tools/texts/write-text-types.ts", emptyCode]]);
  const scenarios = new Map<string, string[]>();

  /** Файл, о котором ещё не говорили, получает самое простое верное содержимое. */
  function add(path: string) {
    const isSpec = [...scenarios.keys()].some((capability) => readySpec(capability) === path);
    if (files.has(path) || isSpec || settings.includes(path)) return;
    files.set(path, path.endsWith(".json") ? "{}\n" : emptyCode);
  }

  return {
    add,
    has: (path: string) => files.has(path),
    put: (path: string, text: string) => files.set(path, text),
    textOf: (path: string) => files.get(path),
    scenarios,
    addCapability(name: string, count = 2) {
      scenarios.set(
        name,
        Array.from({ length: count }, (_, index) => `Пример ${index + 1}`),
      );
    },
    /** Помечает в файле требование возможности. */
    mark(capability: string, path: string) {
      add(path);
      const comment = `// Requirement: ${capability} / Требование\n`;
      editFile(files, path, (text) => comment + text);
    },
    /** Файл `path` берёт файл `imported`. */
    connect(path: string, imported: string) {
      add(path);
      add(imported);
      const address = relative(dirname(path), imported);
      const reference = address.startsWith(".") ? address : `./${address}`;
      editFile(files, path, (text) => `import "${reference}";\n${text}`);
    },
    /** Изменение описывает возможность одним новым сценарием, который ждёт своей задачи. */
    addChange(change: string, capability: string) {
      const place = `openspec/changes/${change}`;
      files.set(`${place}/specs/${capability}/spec.md`, describeCapability(["Новый пример"]));
      files.set(`${place}/tasks.md`, "- [ ] 1.1 Сделать. Сценарии: «Новый пример»\n");
    },
    writeTo(root: string) {
      for (const name of settings) copyFileSync(name, join(root, name));
      const specs = Array.from(
        scenarios,
        ([name, names]) => [readySpec(name), describeCapability(names)] as const,
      );
      for (const [path, text] of [...files, ...specs]) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), text);
      }
    },
  };
}
