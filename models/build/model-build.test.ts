import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "vitest";
import { createModelFolder } from "../../tests/fixtures/model-folder.ts";
import { checkInventory } from "./inventory/check-inventory.ts";
import { readInventory } from "./inventory/inventory.ts";
import { type BuildTools, buildModels } from "./model-build.ts";
import { modelFolder } from "./model-folder.ts";

const fixture = pathToFileURL(resolve("tests/fixtures/tiny-description.ts")).href;
const description = (title: string) =>
  `import { tinyDescription } from "${fixture}";
export default tinyDescription({ title: "${title}" });`;

const builtBefore = { "built/pebble.glb": "прежний камешек", "built/twig.glb": "прежняя веточка" };

/** Папка с двумя крошечными моделями, которые собираются без потоков и без браузера. */
function createTinyFolder(files: Record<string, string> = {}) {
  const folder = createModelFolder({
    "descriptions/pebble.model.ts": description("Камешек"),
    "descriptions/twig.model.ts": description("Веточка"),
    ...files,
  });
  const lines: string[] = [];
  const build = (models: string[] = [], tools: Partial<BuildTools> = {}) =>
    buildModels(
      folder.root,
      { models, isDraft: false },
      {
        say: (line) => lines.push(line),
        openPictures: async () => ({
          compress: async ({ color }) => Buffer.from(color),
          close: async () => {},
        }),
        ...tools,
      },
    );
  return { ...folder, build, lines };
}

test("после сборки файлы стоят на местах, опись с ними сходится, а временной папки нет", async () => {
  const { root, build, contentsOf } = createTinyFolder({ "built/moss.glb": "лишняя" });
  await build();
  expect(Object.keys(contentsOf("built"))).toEqual([
    "inventory.json",
    "moss.glb",
    "pebble.glb",
    "twig.glb",
  ]);
  expect(checkInventory(root)).toEqual([
    "Файла moss.glb нет в описи. Удали его или собери модель moss",
  ]);
  expect(readdirSync(root).sort()).toEqual(["built", "descriptions"]);
});

test("сборка одной модели не трогает запись о другой, а сборка всех забывает удалённую", async () => {
  const { root, build, write, lines } = createTinyFolder();
  const recorded = () => Object.keys(readInventory(modelFolder(root).inventory));
  await build();
  lines.length = 0;
  write({ "descriptions/twig.model.ts": description("Сучок") });
  await build(["twig"]);
  expect(recorded()).toEqual(["pebble", "twig"]);
  expect(lines.slice(1)).toEqual(["twig: изменилось название"]);
  rmSync(join(root, "descriptions", "pebble.model.ts"));
  await build();
  expect(recorded()).toEqual(["twig"]);
});

// Scenario: models/model-build / Строка о модели
test("Строка о модели: собраны две модели", async () => {
  const { build, lines } = createTinyFolder();
  await build(["twig", "pebble"]);
  expect(lines.map((line) => line.split(":")[0])).toEqual([
    "twig «Веточка»",
    "pebble «Камешек»",
    "twig",
    "pebble",
  ]);
  expect(lines.slice(2)).toEqual(["twig: новая модель", "pebble: новая модель"]);
});

// Scenario: models/model-build / Названной модели нет
test("Названной модели нет: вместе с ней названа существующая", async () => {
  const { build, contentsOf } = createTinyFolder(builtBefore);
  const before = contentsOf("built");
  await expect(build(["pebble", "moss"])).rejects.toThrow(
    "Модели moss нет. Есть модели: pebble, twig",
  );
  expect(contentsOf("built")).toEqual(before);
});

// Scenario: models/model-build / Одна из двух моделей не собралась
test("Одна из двух моделей не собралась: диск отказал при записи", async () => {
  const { root, build, contentsOf } = createTinyFolder(builtBefore);
  const before = contentsOf("built");
  const failOnSecond: BuildTools["writeFile"] = (path, content) => {
    if (path.includes("twig")) throw new Error("на диске нет места");
    writeFileSync(path, content);
  };
  await expect(build([], { writeFile: failOnSecond })).rejects.toThrow("на диске нет места");
  expect(contentsOf("built")).toEqual(before);
  expect(readdirSync(root).sort()).toEqual(["built", "descriptions"]);
});

// Scenario: models/lossless-packing / Сжатие испортило модель
test("Сжатие испортило модель: прежний файл остался на месте", async () => {
  const { build, contentsOf } = createTinyFolder(builtBefore);
  const before = contentsOf("built");
  const compress: BuildTools["compress"] = async (file, files) => {
    const document = await files.readBinary(file);
    const points = document
      .getRoot()
      .listMeshes()[0]
      ?.listPrimitives()[0]
      ?.getAttribute("POSITION");
    points?.setElement(0, [5, 5, 5]);
    return files.writeBinary(document);
  };
  await expect(build(["pebble"], { compress })).rejects.toThrow(
    "Модель pebble: сжатие изменило вершины части Stone. Файл не записан",
  );
  expect(contentsOf("built")).toEqual(before);
});
