import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ModelInventory } from "../../models/build/inventory/inventory.ts";
import { runInProject } from "./run-in-project.ts";
import type { TrialModel } from "./trial-description.ts";

const descriptionCode = pathToFileURL(resolve("tests/fixtures/trial-description.ts")).href;

/** Описания, с которых начинает каждый тест. */
const known: Record<string, TrialModel> = {
  pebble: {
    title: "Камешек",
    license: "own",
    material: "Stone",
    parts: { Stone: [0.5, 0.5, 0.5], Chip: [0.7, 0.6, 0.5] },
    motions: ["Roll"],
    bone: "root",
    movedBone: "root",
  },
  twig: {
    title: "Веточка",
    license: "own",
    material: "Wood",
    parts: { Stick: [0.4, 0.3, 0.2] },
    motions: [],
    bone: "root",
    movedBone: "root",
  },
};

type Folder = "built" | "draft";

/** Файлы пробной папки моделей. */
const trialFolder = (root: string) => ({
  root,
  inventoryFile: join(root, "built", "inventory.json"),
  descriptionFile: (name: string) => join(root, "descriptions", `${name}.model.ts`),
  modelFile: (name: string, folder: Folder = "built") => join(root, folder, `${name}.glb`),
  /** Файлы папки. Если папки нет, в ней пусто. */
  filesIn: (folder: Folder) =>
    existsSync(join(root, folder)) ? readdirSync(join(root, folder)).sort() : [],
});

/** Описания моделей, которые меняет агент. */
function createTrialDescriptions({ root, descriptionFile }: ReturnType<typeof trialFolder>) {
  const models = new Map<string, TrialModel>();

  function write(name: string, model: TrialModel, comment = "Пробное описание.") {
    models.set(name, model);
    mkdirSync(join(root, "descriptions"), { recursive: true });
    const code = [
      `// ${comment}`,
      `import { describeTrial } from "${descriptionCode}";`,
      `export default describeTrial(${JSON.stringify(model, null, 2)});`,
    ];
    writeFileSync(descriptionFile(name), `${code.join("\n")}\n`);
  }

  function find(name: string): TrialModel {
    const model = models.get(name);
    if (!model) throw new Error(`В пробной папке нет описания модели ${name}`);
    return model;
  }

  function change(name: string, edit: (model: TrialModel) => Partial<TrialModel>) {
    const model = find(name);
    write(name, { ...model, ...edit(model) });
  }

  return {
    describe: (name: string) => write(name, known[name] as TrialModel),
    find,
    change,
    editComment: (name: string) => write(name, find(name), "Другой комментарий."),
  };
}

/** Пробная папка моделей. Программы сборки и сверки в ней работают настоящие. */
export function createTrialModels(root: string) {
  const folder = trialFolder(root);
  let browsersFolder: string | undefined;

  /** Запускает программу проекта. Первым словом она получает пробную папку. */
  function run(program: string, words: string[]) {
    const script = resolve(program);
    const extra = browsersFolder && { PLAYWRIGHT_BROWSERS_PATH: browsersFolder };
    const { status, stdout, stderr } = runInProject(
      root,
      process.execPath,
      [script, root, ...words],
      extra || {},
    );
    return { exitCode: status, output: stdout + stderr };
  }

  /** Собирает модель и отдаёт файл, каким он был до сжатия. */
  function buildUncompressed(name: string): Buffer {
    const file = join(root, `${name}-uncompressed.glb`);
    const { exitCode, output } = run("tests/fixtures/write-uncompressed-model.ts", [name, file]);
    if (exitCode !== 0) throw new Error(output);
    return readFileSync(file);
  }

  return {
    ...folder,
    ...createTrialDescriptions(folder),
    loseBrowser: () => {
      browsersFolder = join(root, "no-browsers");
    },
    removeModel: (name: string) => rmSync(folder.modelFile(name)),
    readInventory: (): ModelInventory =>
      JSON.parse(readFileSync(folder.inventoryFile, "utf8")).models,
    build: (...words: string[]) => run("models/build/build-models.ts", words),
    check: () => run("models/build/check-models.ts", []),
    buildUncompressed,
  };
}

export type TrialModels = ReturnType<typeof createTrialModels>;
