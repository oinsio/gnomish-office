import { join } from "node:path";
import { changeJson, type SourceEdit } from "./model-set-files.ts";

type Inventory = { models: Record<string, { license: string; parts: Record<string, string> }> };

/** Папка готовых моделей проекта. */
export const builtFolder = "models/built";

/** Меняет запись описи моделей о готовой модели. */
const changeRecord =
  (model: string, change: (record: Inventory["models"][string]) => void): SourceEdit =>
  (root) =>
    changeJson<Inventory>(join(root, builtFolder, "inventory.json"), ({ models }) => {
      const record = models[model];
      if (!record) throw new Error(`В описи моделей нет модели ${model}`);
      change(record);
    });

export const changeBuiltLicense = (model: string, license: string) =>
  changeRecord(model, (record) => {
    record.license = license;
  });

export const removeBuiltPart = (model: string, part: string) =>
  changeRecord(model, ({ parts }) => {
    if (!parts[part]) throw new Error(`В модели ${model} и так нет части ${part}`);
    delete parts[part];
  });
