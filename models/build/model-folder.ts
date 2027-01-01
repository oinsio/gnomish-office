import { join } from "node:path";

/** Окончание файла готовой модели. */
export const modelFileEnding = ".glb";

/** Где что лежит в папке моделей. */
export const modelFolder = (root: string) => ({
  descriptions: join(root, "descriptions"),
  built: join(root, "built"),
  draft: join(root, "draft"),
  /** Сюда сборка пишет файлы, пока не готовы все названные модели. */
  unfinished: join(root, ".building"),
  inventory: join(root, "built", "inventory.json"),
  /** Папки, из содержимого которых получаются модели. */
  sources: ["build", "descriptions", "sources"].map((name) => join(root, name)),
});

export type ModelFolder = ReturnType<typeof modelFolder>;

export const modelFileName = (model: string) => `${model}${modelFileEnding}`;
