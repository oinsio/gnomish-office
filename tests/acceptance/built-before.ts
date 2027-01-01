import { readFileSync } from "node:fs";
import type { TrialModels } from "../fixtures/trial-models.ts";

/** Готовые файлы и опись, какими они были до действия из сценария. */
export function createBuiltBefore(trialModels: TrialModels) {
  const files = new Map<string, Buffer>();
  let inventory = "";

  function remember() {
    for (const file of trialModels.filesIn("built")) {
      const model = file.replace(".glb", "");
      if (file !== model) files.set(model, readFileSync(trialModels.modelFile(model)));
    }
    inventory = readFileSync(trialModels.inventoryFile, "utf8");
  }

  function fileOf(model: string): Buffer {
    const file = files.get(model);
    if (!file) throw new Error(`До действия модели ${model} не было`);
    return file;
  }

  return { remember, fileOf, inventory: () => inventory };
}

export type BuiltBefore = ReturnType<typeof createBuiltBefore>;
