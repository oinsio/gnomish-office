import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { expect, test } from "vitest";
import { buildModelSet } from "./model-set.ts";
import { setFolders } from "./repository-sets.ts";

// Scenario: scene/model-sets / Оба набора полные
test("В репозитории есть оба набора", () => {
  expect(setFolders.map(({ name }) => name)).toEqual(expect.arrayContaining(["blocks", "gnomes"]));
});

// Scenario: scene/model-sets / Оба набора полные
test.each(setFolders)("Набор $name полный", (folder) => {
  expect(() => buildModelSet(folder)).not.toThrow();
});

const setsFolder = join(import.meta.dirname, "../model-sets");
const megabyte = 1_000_000;

test("Файлы моделей всех наборов вместе занимают не больше 10 мегабайт", () => {
  const sizes = readdirSync(setsFolder, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(".glb"))
    .map((path) => statSync(join(setsFolder, path)).size);
  expect(sizes.length).toBeGreaterThan(0);
  expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(10 * megabyte);
});

/** Имена материалов из начала файла GLB: 20 байт заголовка, а за ними описание модели в JSON. */
function materialsOf(set: string, file: string): (string | undefined)[] {
  const content = readFileSync(join(setsFolder, set, "models", file));
  const description = JSON.parse(content.toString("utf8", 20, 20 + content.readUInt32LE(12)));
  return description.materials.map(({ name }: { name?: string }) => name);
}

const namedParts = setFolders.flatMap((folder) =>
  Object.values(buildModelSet(folder).passports).map(({ file, accentParts, textPart }) => ({
    set: folder.name,
    file: basename(new URL(file, "file:///").pathname),
    parts: textPart === undefined ? accentParts : [...accentParts, textPart],
  })),
);

test.each(namedParts.filter(({ parts }) => parts.length > 0))(
  "Части, названные паспортом, есть в файле $set/$file",
  ({ set, file, parts }) => {
    expect(materialsOf(set, file)).toEqual(expect.arrayContaining(parts));
  },
);

test.each(setFolders)("Паспорт вывески набора $name называет место для текста", (folder) => {
  expect(buildModelSet(folder).passports.statusSign.textPart).toBeDefined();
});
