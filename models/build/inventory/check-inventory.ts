import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { modelFileEnding, modelFileName, modelFolder } from "../model-folder.ts";
import { fingerprintDescriptions } from "./descriptions-fingerprint.ts";
import { takeFingerprint } from "./fingerprint.ts";
import { InventoryProblem, type ModelInventory, readInventory } from "./inventory.ts";

const buildAll = "npm run models:build";
const buildOne = (model: string) => `${buildAll} -- ${model}`;

function checkFile(folder: string, model: string, fingerprint: string): string[] {
  const path = join(folder, modelFileName(model));
  if (!existsSync(path)) return [`Файла модели ${model} нет. Собери модель: ${buildOne(model)}`];
  if (takeFingerprint(readFileSync(path)) === fingerprint) return [];
  return [`Файл модели ${model} изменён не сборкой. Пересобери модель: ${buildOne(model)}`];
}

function adviseAboutExtra(file: string): string {
  const unknown = `Файла ${file} нет в описи. Удали его`;
  if (!file.endsWith(modelFileEnding)) return unknown;
  return `${unknown} или собери модель ${basename(file, modelFileEnding)}`;
}

function findExtraFiles(folder: string, inventoryFile: string, models: string[]): string[] {
  const known = new Set([inventoryFile, ...models.map(modelFileName)]);
  const isExtra = (file: string) => !known.has(file) && !file.startsWith(".");
  return existsSync(folder) ? readdirSync(folder).filter(isExtra).sort() : [];
}

function checkDescriptions(models: ModelInventory, fingerprint: string): string[] {
  const outdated = Object.entries(models)
    .filter(([, { descriptions }]) => descriptions !== fingerprint)
    .map(([model]) => model);
  if (outdated.length === 0) return [];
  const names = outdated.join(", ");
  return [`Описания изменились, а модели не пересобраны: ${names}. Запусти ${buildAll}`];
}

/**
 * Сверяет опись с файлами готовых моделей и с описаниями. Отдаёт каждое расхождение готовым
 * сообщением. Ничего не собирает и не меняет.
 */
// Requirement: models/model-inventory / Сверка описи
// Requirement: models/model-inventory / Описи нет или она повреждена
export function checkInventory(root: string, browserVersion?: string): string[] {
  const folder = modelFolder(root);
  const models = readInventory(folder.inventory);
  if (models === InventoryProblem.missing) return [`Описи моделей нет. Запусти ${buildAll}`];
  if (models === InventoryProblem.unreadable) {
    return [`Опись моделей не читается. Запусти ${buildAll}`];
  }
  const descriptions = fingerprintDescriptions(root, folder.sources, browserVersion);
  const extra = findExtraFiles(folder.built, basename(folder.inventory), Object.keys(models));
  return [
    ...Object.entries(models).flatMap(([model, { file }]) => checkFile(folder.built, model, file)),
    ...checkDescriptions(models, descriptions),
    ...extra.map(adviseAboutExtra),
  ];
}
