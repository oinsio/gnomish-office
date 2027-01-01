import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { expect, test } from "vitest";
import { type ActorRole, propRoles, singleModelRoles } from "../roles.ts";
import type { Acting } from "./model-passport.ts";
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

const gnomeNames = ["boy", "girl", "blonde", "brunette", "elder", "sage", "jolly"];

/** Набор репозитория с этим кодом. */
function setNamed(code: string) {
  const folder = setFolders.find(({ name }) => name === code);
  if (!folder) throw new Error(`В репозитории нет набора ${code}`);
  return buildModelSet(folder);
}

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
type Source = { file: string; built?: string };

const builtFolder = join(import.meta.dirname, "../../../models/built");

/** Описание модели из начала файла GLB: оно идёт за заголовком в 20 байт и записано в JSON. */
function describeModel(set: string, { file, built }: Source): ModelContents {
  const path =
    built === undefined
      ? join(setsFolder, set, "models", fileOf(file))
      : join(builtFolder, `${built}.glb`);
  const content = readFileSync(path);
  return JSON.parse(content.toString("utf8", 20, 20 + content.readUInt32LE(12)));
}

const namesOf = (named: Named[] = []) => named.map(({ name }) => name);
const fileOf = (address: string) => basename(new URL(address, "file:///").pathname);

const namedParts = setFolders.flatMap((folder) => {
  const { passports } = buildModelSet(folder);
  return propRoles.map((role) => {
    const { file, accentParts, textPart } = passports[role];
    const parts = textPart === undefined ? accentParts : [...accentParts, textPart];
    return { set: folder.name, file: fileOf(file), parts };
  });
});

test.each(namedParts.filter(({ parts }) => parts.length > 0))(
  "Части, названные паспортом, есть в файле $set/$file",
  ({ set, file, parts }) => {
    expect(namesOf(describeModel(set, { file }).materials)).toEqual(expect.arrayContaining(parts));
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

/** Персонажи всех наборов: роль, её паспорт и каждая модель, которой её показывают. */
const actors = setFolders.flatMap((folder) => {
  const { passports, gnomes } = buildModelSet(folder);
  const { kitten } = passports;
  const crew = Object.values(gnomes?.models ?? {});
  const described = (role: ActorRole, acting: Acting, models: Source[]) => ({
    set: folder.name,
    role: roleNames[role],
    acting,
    models: models.map((model) => describeModel(folder.name, model)),
  });
  return [
    ...singleModelRoles.map((role) => {
      const passport = passports[role];
      return described(role, passport, passport.file === undefined ? crew : [passport]);
    }),
    described("kitten", kitten, kitten.coats),
  ];
});

/** Чего из названного паспортами нет в файлах моделей. Движение нужно каждой модели роли. */
const missing = actors.flatMap(({ set, role, acting, models }) => {
  const motions = Object.values(acting.motions).flat();
  const parts = models.map(({ nodes }) => namesOf(nodes));
  const animations = models.map((model) => namesOf(model.animations));
  const switched = Object.values(acting.switches ?? {}).flat();
  return [
    ...motions
      .filter(({ motion }) => !animations.every((known) => known.includes(motion)))
      .map(({ motion }) => `движение ${motion}`),
    ...motions
      .flatMap(({ part }) => part ?? [])
      .filter((part) => !parts.every((known) => known.includes(part)))
      .map((part) => `часть ${part}`),
    ...switched
      .filter((part) => !parts.some((known) => known.includes(part)))
      .map((part) => `часть ${part}`),
  ].map((named) => `Набор ${set}, роль «${role}»: в файле модели нет: ${named}`);
});

// Scenario: scene/model-actions / Паспорт называет движение, которого нет в файле
// Scenario: scene/model-actions / Паспорт называет часть, которой нет в файле
// Scenario: scene/model-actions / Движения ролей
test("Движения и части, названные паспортами, есть в файлах моделей", () => {
  expect(missing).toEqual([]);
});

test("Кости и материалы, которые называет набор гномов, есть в моделях", () => {
  const { strands, body } = setNamed("gnomes").gnomes ?? {};
  const hairdos = namesOf(describeModel("gnomes", { file: "", built: "hairdos" }).nodes);
  const roots = Object.values(strands?.hairdos ?? {})
    .flat()
    .map(({ root }) => root);
  expect(hairdos).toEqual(expect.arrayContaining(roots));
  const bones = strands?.body.flatMap(({ from, to }) => [from.bone, to.bone]) ?? [];
  for (const built of gnomeNames) {
    const { nodes, materials } = describeModel("gnomes", { file: "", built });
    expect(namesOf(nodes)).toEqual(
      expect.arrayContaining([...bones, strands?.head, strands?.chest, body?.hair, body?.eyes]),
    );
    expect(namesOf(nodes)).toContain(body?.head);
    expect(namesOf(materials)).toContain(body?.materials.hair);
  }
  const wardrobe = namesOf(describeModel("gnomes", { file: "", built: "wardrobe" }).materials);
  expect(wardrobe).toEqual(expect.arrayContaining([body?.materials.eyes, body?.materials.glass]));
});
