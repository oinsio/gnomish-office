import { z } from "zod";
import type { SetFolder } from "./model-set.ts";
import type { BuiltModels } from "./model-source.ts";

// Имена папок и файлов Vite подставляет при сборке, поэтому шаблоны записаны на месте.
const descriptions = import.meta.glob<unknown>("../model-sets/*/set.json", {
  eager: true,
  import: "default",
});
const texts = import.meta.glob<unknown>("../model-sets/*/locales/*.json", {
  eager: true,
  import: "default",
});
/** Адреса моделей. Сами файлы браузер загружает, когда человек входит в цех. */
const models = import.meta.glob<string>("../model-sets/*/models/*.glb", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});

/** Папка готовых моделей проекта. */
const builtFolder = "../../../models/built/";
const builtFiles = import.meta.glob<string>("../../../models/built/*.glb", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
/** Записи описи моделей. Если описи нет, набор назовёт каждую модель, которую в ней не нашёл. */
const inventories = import.meta.glob<unknown>("../../../models/built/inventory.json", {
  eager: true,
  import: "models",
});
const inventorySchema = z.record(
  z.string(),
  z.object({ license: z.string(), parts: z.record(z.string(), z.string()) }),
);

/** Готовые модели проекта, у которых есть и запись в описи, и файл. */
const builtModels: BuiltModels = Object.fromEntries(
  Object.values(inventories)
    .flatMap((inventory) => Object.entries(inventorySchema.parse(inventory)))
    .flatMap(([name, { license, parts }]) => {
      const file = builtFiles[`${builtFolder}${name}.glb`];
      return file === undefined ? [] : [[name, { file, license, parts: Object.keys(parts) }]];
    }),
);

/** Файлы, путь к которым начинается с этой папки, под именами без папки и расширения `extension`. */
function filesIn<Content>(files: Record<string, Content>, folder: string, extension = "") {
  return Object.fromEntries(
    Object.entries(files)
      .filter(([path]) => path.startsWith(folder))
      .map(([path, content]) => [path.slice(folder.length).replace(extension, ""), content]),
  );
}

// Requirement: scene/model-sets / Новый набор одной папкой
/** Папки наборов, которые лежат в `model-sets`. */
export const setFolders: SetFolder[] = Object.entries(descriptions).map(([path, description]) => {
  // Например: ../model-sets/gnomes/
  const folder = path.replace("set.json", "");
  return {
    name: folder.split("/").at(-2) ?? "",
    description,
    models: filesIn(models, `${folder}models/`),
    built: builtModels,
    texts: filesIn(texts, `${folder}locales/`, ".json"),
  };
});
