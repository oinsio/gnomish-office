import { join } from "node:path";
import { assembleModel } from "./assemble-model.ts";
import { BuildFailure } from "./build-failure.ts";
import { describeBuilt } from "./build-report.ts";
import {
  chooseModels,
  findModels,
  type NamedDescription,
  readDescription,
} from "./description-files.ts";
import { fingerprintDescriptions } from "./inventory/descriptions-fingerprint.ts";
import { takeFingerprint } from "./inventory/fingerprint.ts";
import {
  describeModel,
  InventoryProblem,
  type ModelInventory,
  type ModelRecord,
  printInventory,
  readInventory,
} from "./inventory/inventory.ts";
import { describeChanges } from "./inventory/inventory-changes.ts";
import { checkLicenses } from "./licenses.ts";
import { type ModelFolder, modelFileName, modelFolder } from "./model-folder.ts";
import { type Compress, packModel } from "./packing.ts";
import { openPictureBrowser, type PictureCompressor } from "./sheets/picture-browser.ts";
import { usualCrewSize } from "./sheets/sheet-crew.ts";
import { createUnfinishedFiles, type WriteFile } from "./unfinished-files.ts";

/** Что собрать. Без названий собираются все модели. */
export type BuildOrder = { models: string[]; isDraft: boolean };

/** Внешний мир сборки. Тесты подменяют его части. */
export type BuildTools = {
  /** Сообщает человеку строку. */
  say: (line: string) => void;
  openPictures?: () => Promise<PictureCompressor>;
  compress?: Compress;
  writeFile?: WriteFile;
  crewSize?: number;
};

/** Прежняя опись. Если она не читается, восстановить записи можно только сборкой всех моделей. */
function readPrevious({ inventory }: ModelFolder, { models }: BuildOrder): ModelInventory {
  const previous = readInventory(inventory);
  if (previous === InventoryProblem.missing) return {};
  if (previous !== InventoryProblem.unreadable) return previous;
  if (models.length === 0) return {};
  throw new BuildFailure("Опись моделей не читается. Собери все модели: npm run models:build");
}

/**
 * Собирает модели из папки `root`. Готовые файлы и опись заменяет, только когда собрано всё
 * названное. Отказ сообщает ошибкой `BuildFailure`.
 */
// Requirement: models/model-build / Сборка всех моделей
// Requirement: models/model-build / Сборка названных моделей
// Requirement: models/model-build / Черновая сборка
// Requirement: models/model-build / Повторная сборка
// Requirement: models/model-build / Отказ не трогает готовое
// Requirement: models/model-build / Сообщение об отказе
export async function buildModels(root: string, order: BuildOrder, tools: BuildTools) {
  const folder = modelFolder(root);
  const { say, openPictures = openPictureBrowser, crewSize = usualCrewSize() } = tools;
  const chosen = chooseModels(findModels(folder.descriptions), order.models);
  const previous = order.isDraft ? {} : readPrevious(folder, order);
  // Отпечаток берём до сборки. Если описание изменят во время неё, сверка это заметит.
  const descriptions = fingerprintDescriptions(root, folder.sources);
  const named = await Promise.all(
    chosen.map((model) => readDescription(folder.descriptions, model, descriptions)),
  );
  for (const { model, description } of named) checkLicenses(model, description);

  const files = createUnfinishedFiles(folder.unfinished, tools.writeFile);
  const pictures = await openPictures();

  async function build(each: NamedDescription): Promise<ModelRecord> {
    const startedAt = performance.now();
    const { model, description } = each;
    const { compress: compressPicture } = pictures;
    const assembly = { compressPicture, crewSize, isDraft: order.isDraft };
    const { file: raw, triangles } = await assembleModel(each, assembly);
    const { file, data } = await packModel(model, raw, tools.compress);
    files.write(join(order.isDraft ? folder.draft : folder.built, modelFileName(model)), file);
    const milliseconds = performance.now() - startedAt;
    say(describeBuilt(model, description.title, { bytes: file.length, triangles, milliseconds }));
    return describeModel(description, data, { file: takeFingerprint(file), descriptions });
  }

  try {
    files.start();
    const built: ModelInventory = {};
    for (const each of named) built[each.model] = await build(each);
    if (!order.isDraft) {
      const kept = order.models.length > 0 ? previous : {};
      // Опись встаёт на место последней: если перенос прервётся, сверка заметит новые файлы.
      files.write(folder.inventory, printInventory({ ...kept, ...built }));
    }
    files.putInPlace();
    if (!order.isDraft) for (const change of describeChanges(previous, built)) say(change);
  } finally {
    files.remove();
    await pictures.close();
  }
}
