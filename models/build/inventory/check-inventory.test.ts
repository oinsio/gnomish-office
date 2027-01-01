import { mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createModelFolder } from "../../../tests/fixtures/model-folder.ts";
import { modelFolder } from "../model-folder.ts";
import { checkInventory } from "./check-inventory.ts";
import { fingerprintDescriptions } from "./descriptions-fingerprint.ts";
import { takeFingerprint } from "./fingerprint.ts";
import { printInventory } from "./inventory.ts";

const models = ["pebble", "twig"];

/** Папка, в которой всё сходится. Сами модели здесь просто слова: сверка внутрь них не смотрит. */
function createMatchingFolder() {
  const folder = createModelFolder();
  const { root, write } = folder;
  const descriptions = { "descriptions/pebble.model.ts": "1", "descriptions/twig.model.ts": "2" };
  write({ ...descriptions, "build/build.ts": "3", "sources/rig.glb": "4" });
  const fingerprint = fingerprintDescriptions(root, modelFolder(root).sources);
  const recordOf = (model: string) => ({
    title: model,
    license: "own",
    file: takeFingerprint(`модель ${model}`),
    descriptions: fingerprint,
    parts: {},
    motions: {},
    pictures: {},
  });
  const inventory = Object.fromEntries(models.map((model) => [model, recordOf(model)]));
  write({
    "built/pebble.glb": "модель pebble",
    "built/twig.glb": "модель twig",
    "built/inventory.json": printInventory(inventory),
  });
  return folder;
}

const editedPebble =
  "Файл модели pebble изменён не сборкой. Пересобери модель: npm run models:build -- pebble";
const noTwig = "Файла модели twig нет. Собери модель: npm run models:build -- twig";
const outdated =
  "Описания изменились, а модели не пересобраны: pebble, twig. Запусти npm run models:build";
const missing = "Описи моделей нет. Запусти npm run models:build";
const unreadable = "Опись моделей не читается. Запусти npm run models:build";

// Scenario: models/model-inventory / Всё сходится
test("Всё сходится: сверку запустили дважды", () => {
  const { root, contentsOf } = createMatchingFolder();
  const before = contentsOf("built");
  expect(checkInventory(root)).toEqual([]);
  expect(checkInventory(root)).toEqual([]);
  expect(contentsOf("built")).toEqual(before);
});

// Scenario: models/model-build / Черновик не мешает сверке
test("Черновик не мешает сверке: черновика нет в описи", () => {
  const { root, write } = createMatchingFolder();
  write({ "draft/moss.glb": "черновик" });
  expect(checkInventory(root)).toEqual([]);
});

// Scenario: models/model-inventory / Файл изменён не сборкой
test.each([
  ["в нём изменён один байт", "модель pebblf"],
  ["он заменён пустым", ""],
])("Файл изменён не сборкой: %s", (_case, content) => {
  const { root, write } = createMatchingFolder();
  write({ "built/pebble.glb": content });
  expect(checkInventory(root)).toEqual([editedPebble]);
});

// Scenario: models/model-inventory / Описания изменились без пересборки
test.each([
  ["изменён код сборки", { "build/build.ts": "новый код" }],
  ["изменён входной файл со скелетом", { "sources/rig.glb": "другой скелет" }],
  ["добавлено новое описание", { "descriptions/moss.model.ts": "5" }],
])("Описания изменились без пересборки: %s", (_case, files) => {
  const { root, write } = createMatchingFolder();
  write(files);
  expect(checkInventory(root)).toEqual([outdated]);
});

// Scenario: models/model-inventory / Описания изменились без пересборки
test("Описания изменились без пересборки: файл описания переименован", () => {
  const { root } = createMatchingFolder();
  const descriptions = join(root, "descriptions");
  renameSync(join(descriptions, "twig.model.ts"), join(descriptions, "stick.model.ts"));
  expect(checkInventory(root)).toEqual([outdated]);
});

// Scenario: models/model-inventory / Описания изменились без пересборки
test.each([
  ["файл теста", "descriptions/paint.test.ts"],
  ["служебный файл операционной системы", "descriptions/.DS_Store"],
])("Описания изменились без пересборки: %s в отпечаток не входит", (_case, file) => {
  const { root, write } = createMatchingFolder();
  write({ [file]: "содержимое" });
  expect(checkInventory(root)).toEqual([]);
});

// Scenario: models/model-inventory / Описания изменились без пересборки
test("Описания изменились без пересборки: обновился браузер для картинок", () => {
  const { root } = createMatchingFolder();
  const { sources } = modelFolder(root);
  expect(fingerprintDescriptions(root, sources, "1.66.0")).not.toBe(
    fingerprintDescriptions(root, sources, "1.67.0"),
  );
});

// Scenario: models/model-inventory / Два расхождения сразу
test("Два расхождения сразу: у одной модели изменены и файл, и описания", () => {
  const { root, write } = createMatchingFolder();
  write({ "built/pebble.glb": "правка", "build/build.ts": "новый код" });
  expect(checkInventory(root)).toEqual([editedPebble, outdated]);
});

// Scenario: models/model-inventory / Файла модели нет
test("Файла модели нет: нет ни одного готового файла", () => {
  const { root } = createMatchingFolder();
  for (const model of models) rmSync(join(root, "built", `${model}.glb`));
  expect(checkInventory(root)).toEqual([
    "Файла модели pebble нет. Собери модель: npm run models:build -- pebble",
    noTwig,
  ]);
});

// Scenario: models/model-inventory / Лишний файл
test.each([
  ["файл не модели", "notes.txt", "Файла notes.txt нет в описи. Удали его"],
  ["файл модели", "moss.glb", "Файла moss.glb нет в описи. Удали его или собери модель moss"],
])("Лишний файл: %s", (_case, file, message) => {
  const { root, write } = createMatchingFolder();
  write({ [`built/${file}`]: "лишнее" });
  expect(checkInventory(root)).toEqual([message]);
});

// Scenario: models/model-inventory / Описи нет
test("Описи нет: готовые файлы лежат", () => {
  const { root } = createMatchingFolder();
  rmSync(join(root, "built", "inventory.json"));
  expect(checkInventory(root)).toEqual([missing]);
});

// Scenario: models/model-inventory / Описи нет
test("Описи нет: нет и папки готовых моделей", () => {
  const { root } = createModelFolder();
  mkdirSync(join(root, "descriptions"));
  expect(checkInventory(root)).toEqual([missing]);
});

const spoil = (text: string, change: (inventory: ReturnType<typeof JSON.parse>) => void) => {
  const inventory = JSON.parse(text);
  change(inventory);
  return JSON.stringify(inventory);
};

// Scenario: models/model-inventory / Опись повреждена
test.each<[string, (text: string) => string]>([
  ["файл пуст", () => ""],
  ["файл обрывается на середине", (text) => text.slice(0, 100)],
  ["в записи нет отпечатка файла", (text) => spoil(text, ({ models }) => delete models.twig.file)],
  [
    "номер формата незнаком",
    (text) => spoil(text, (inventory) => Object.assign(inventory, { format: 2 })),
  ],
  [
    "в описи лишнее поле",
    (text) => spoil(text, (inventory) => Object.assign(inventory, { note: "" })),
  ],
  [
    "в записи лишнее поле",
    (text) => spoil(text, ({ models }) => Object.assign(models.twig, { note: "" })),
  ],
])("Опись повреждена: %s", (_case, damage) => {
  const { root, write } = createMatchingFolder();
  const text = readFileSync(join(root, "built", "inventory.json"), "utf8");
  write({ "built/inventory.json": damage(text) });
  expect(checkInventory(root)).toEqual([unreadable]);
});
