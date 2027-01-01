import { globSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { BuildFailure } from "./build-failure.ts";
import type { ModelDescription } from "./model-description.ts";

const descriptionEnding = ".model.ts";

/** Описание модели, её имя и адрес, по которому его читают и потоки сборки. */
export type NamedDescription = { model: string; url: string; description: ModelDescription };

/** Имена всех моделей, которые описаны в папке. */
export const findModels = (folder: string): string[] =>
  globSync(`*${descriptionEnding}`, { cwd: folder })
    .map((file) => basename(file, descriptionEnding))
    .sort();

/** Выбирает названные модели, каждую один раз. Если не названо ничего, берёт все. */
export function chooseModels(existing: string[], named: string[]): string[] {
  const unknown = named.find((model) => !existing.includes(model));
  if (unknown !== undefined) {
    throw new BuildFailure(`Модели ${unknown} нет. Есть модели: ${existing.join(", ")}`);
  }
  return named.length > 0 ? [...new Set(named)] : existing;
}

/**
 * Читает описание. Node.js запоминает прочитанный код по адресу, поэтому в адресе стоит отпечаток
 * описаний: после правки адрес другой.
 */
export async function readDescription(
  folder: string,
  model: string,
  fingerprint: string,
): Promise<NamedDescription> {
  const url = `${pathToFileURL(join(folder, `${model}${descriptionEnding}`))}?${fingerprint}`;
  try {
    return { model, url, description: (await import(/* @vite-ignore */ url)).default };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const message = `Описание модели ${model} не читается: ${reason}. Исправь описание модели`;
    throw new BuildFailure(message, { cause: error });
  }
}
