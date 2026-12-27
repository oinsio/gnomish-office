import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { expect, test } from "vitest";
import { singleModelRoles } from "../roles.ts";
import { buildModelSet, roleNames } from "./model-set.ts";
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

type Named = { name?: string };
type ModelContents = { materials: Named[]; nodes: Named[]; animations?: Named[] };

/** Описание модели из начала файла GLB: оно идёт за заголовком в 20 байт и записано в JSON. */
function describeModel(set: string, file: string): ModelContents {
  const content = readFileSync(join(setsFolder, set, "models", file));
  return JSON.parse(content.toString("utf8", 20, 20 + content.readUInt32LE(12)));
}

const namesOf = (named: Named[] = []) => named.map(({ name }) => name);
const fileOf = (address: string) => basename(new URL(address, "file:///").pathname);

const namedParts = setFolders.flatMap((folder) =>
  Object.values(buildModelSet(folder).passports).flatMap((passport) => {
    if ("coats" in passport) return [];
    const { file, accentParts, textPart } = passport;
    const parts = textPart === undefined ? accentParts : [...accentParts, textPart];
    return [{ set: folder.name, file: fileOf(file), parts }];
  }),
);

test.each(namedParts.filter(({ parts }) => parts.length > 0))(
  "Части, названные паспортом, есть в файле $set/$file",
  ({ set, file, parts }) => {
    expect(namesOf(describeModel(set, file).materials)).toEqual(expect.arrayContaining(parts));
  },
);

test.each(
  setFolders.flatMap((folder) => [
    { set: folder.name, role: "statusSign" as const, folder },
    { set: folder.name, role: "taskCube" as const, folder },
  ]),
)("Паспорт $role набора $set называет место для текста", ({ role, folder }) => {
  expect(buildModelSet(folder).passports[role].textPart).toBeDefined();
});

/** Все движения и части, названные паспортами персонажей, с набором и русским именем роли. */
const namedMotions = setFolders.flatMap((folder) => {
  const { passports } = buildModelSet(folder);
  const { kitten } = passports;
  const actors = [
    ...singleModelRoles.map((role) => ({ role, ...passports[role] })),
    ...kitten.coats.map(({ file }) => ({ role: "kitten" as const, file, motions: kitten.motions })),
  ];
  return actors.flatMap(({ role, file, motions }) => {
    const { nodes, animations } = describeModel(folder.name, fileOf(file));
    const shared = { set: folder.name, role: roleNames[role] };
    return Object.values(motions)
      .flat()
      .flatMap(({ motion, part }) => [
        { ...shared, kind: "движение", name: motion, known: namesOf(animations) },
        ...(part === undefined
          ? []
          : [{ ...shared, kind: "часть", name: part, known: namesOf(nodes) }]),
      ]);
  });
});

// Scenario: scene/model-actions / Паспорт называет движение, которого нет в файле
// Scenario: scene/model-actions / Паспорт называет часть, которой нет в файле
test("Движения и части, названные паспортами, есть в файлах моделей", () => {
  const missing = namedMotions.filter(({ name, known }) => !known.includes(name));
  const described = missing.map(
    ({ set, role, kind, name }) =>
      `Набор ${set}, роль «${role}»: в файле модели нет: ${kind} ${name}`,
  );
  expect(described).toEqual([]);
});
