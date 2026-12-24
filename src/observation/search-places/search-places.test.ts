import { mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { allHomes } from "./known-places.ts";
import { createSearchPlaces } from "./search-places.ts";

function createComputer(paths: string[] = []) {
  const { path: root, remove } = createTemporaryFolder([".gnomish/", ...paths]);
  onTestFinished(remove);
  const at = (path: string) => join(root, path);
  const settings = {
    homeFolder: root,
    defaultHome: at(".gnomish"),
    placesFile: at(".gnomish-office/search-places.json"),
  };
  return { at, settings, places: createSearchPlaces(settings) };
}

const homesOf = async (places: ReturnType<typeof createSearchPlaces>) =>
  allHomes((await places.read()).places).map(({ path }) => path);

function writePlacesFile(file: string, content: string) {
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, content);
}

// Scenario: observation/search-places / Неподходящий путь
test.each([
  ["пустая строка", () => "", "incompletePath"],
  ["одни пробелы", () => "   ", "incompletePath"],
  ["папка другого человека через ~", () => "~anna/gnomish", "incompletePath"],
  ["projects это файл", (at: (path: string) => string) => at("odd"), "noProjects"],
])("Неподходящий путь: %s", async (_case, pathOn, reason) => {
  const { at, places } = createComputer(["odd/projects"]);
  expect(await places.add(pathOn(at))).toEqual({ outcome: "refused", reason });
  expect(await homesOf(places)).toEqual([at(".gnomish")]);
});

// Scenario: observation/search-places / Папку добавляют второй раз
test("Папку добавляют второй раз: папка по умолчанию", async () => {
  const { at, places } = createComputer([".gnomish/projects/"]);
  expect(await places.add(at(".gnomish"))).toEqual({ outcome: "refused", reason: "alreadyAdded" });
  expect(await homesOf(places)).toEqual([at(".gnomish")]);
});

test("Две просьбы сразу не теряют друг друга", async () => {
  const { at, places } = createComputer(["one/projects/", "two/projects/"]);
  await Promise.all([places.add(at("one")), places.add(at("two"))]);
  expect(await homesOf(places)).toEqual([at(".gnomish"), at("one"), at("two")]);
});

test("Добавленная раньше папка стала папкой по умолчанию", async () => {
  const { at, settings, places } = createComputer(["work/projects/"]);
  symlinkSync(at("work"), at("link"));
  await places.add(at("work"));
  const moved = createSearchPlaces({ ...settings, defaultHome: at("link") });
  expect(await homesOf(moved)).toEqual([at("link")]);
});

test("Место убирают дважды", async () => {
  const { at, places } = createComputer(["work/projects/"]);
  await places.add(at("work"));
  await places.remove(at("work"));
  expect(await places.remove(at("work"))).toEqual({ outcome: "changed" });
  expect(await homesOf(places)).toEqual([at(".gnomish")]);
});

// Scenario: observation/search-places / Файл с местами испорчен
test.each([
  ["записан наполовину", '{"version":1,"places":["/Vol'],
  ["незнакомый номер версии", '{"version":2,"places":[]}'],
])("Файл с местами испорчен: %s", async (_case, content) => {
  const { at, settings, places } = createComputer(["work/projects/"]);
  writePlacesFile(settings.placesFile, content);
  expect(await homesOf(places)).toEqual([at(".gnomish")]);
  expect((await places.read()).brokenFile).toBe(settings.placesFile);
  expect(await places.add(at("work"))).toEqual({
    outcome: "fileBroken",
    file: settings.placesFile,
  });
  expect(readFileSync(settings.placesFile, "utf8")).toBe(content);
});

test("Файл с местами исправили, пока приложение работало", async () => {
  const { at, settings, places } = createComputer();
  writePlacesFile(settings.placesFile, "{");
  await places.read();
  writePlacesFile(settings.placesFile, JSON.stringify({ version: 1, places: [at("work")] }));
  expect(await homesOf(places)).toEqual([at(".gnomish"), at("work")]);
  expect((await places.read()).brokenFile).toBeNull();
});

test("Рядом с файлом мест не остаётся временных файлов", async () => {
  const { at, places } = createComputer(["work/projects/"]);
  await places.add(at("work"));
  expect(readdirSync(at(".gnomish-office"))).toEqual(["search-places.json"]);
});
