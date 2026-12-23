import { chmodSync, rmSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createPaths, createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { readFactoryHome } from "./factory-home.ts";

function createHome(paths: string[]): string {
  const folder = createTemporaryFolder(paths);
  onTestFinished(folder.remove);
  return folder.path;
}

function forbidReading(path: string): void {
  chmodSync(path, 0o000);
  onTestFinished(() => chmodSync(path, 0o700));
}

const instances = async (home: string) =>
  (await readFactoryHome(home)).factories.map((f) => `${f.project}/${f.instanceName}`);

// Scenario: observation/factory-discovery / Три проекта с фабриками
test("Три проекта с фабриками", async () => {
  const home = createHome([
    "projects/bakery/serve/default/",
    "projects/gnomish-factory/serve/default/",
    "projects/weather/serve/default/",
  ]);
  expect((await readFactoryHome(home)).factories).toEqual([
    { home, project: "bakery", instanceName: "default" },
    { home, project: "gnomish-factory", instanceName: "default" },
    { home, project: "weather", instanceName: "default" },
  ]);
});

// Scenario: observation/factory-discovery / Две фабрики одного проекта
test("Две фабрики одного проекта", async () => {
  const home = createHome(["projects/bakery/serve/default/", "projects/bakery/serve/second/"]);
  expect(await instances(home)).toEqual(["bakery/default", "bakery/second"]);
});

// Scenario: observation/factory-discovery / Посторонние файлы
test("Посторонние файлы", async () => {
  const home = createHome([
    "projects/bakery/serve/default/",
    "projects/bakery/serve/notes.txt",
    "projects/bakery/serve/.cache/",
    "projects/.trash/serve/default/",
    "projects/readme.txt",
  ]);
  expect(await instances(home)).toEqual(["bakery/default"]);
});

// Scenario: observation/factory-discovery / Проект настроен, но фабрику не запускали
test.each([
  ["папки serve нет", ["projects/new-shop/project.yaml"]],
  ["папка serve пуста", ["projects/new-shop/project.yaml", "projects/new-shop/serve/"]],
])("Проект настроен, но фабрику не запускали: %s", async (_case, paths) => {
  const home = createHome(paths);
  expect(await readFactoryHome(home)).toEqual({
    availability: "available",
    factories: [],
    neverStartedProjects: [{ home, project: "new-shop" }],
    unreadableFolders: [],
  });
});

test("Папка без project.yaml и фабрик не считается проектом", async () => {
  const home = createHome(["projects/drafts/"]);
  expect((await readFactoryHome(home)).neverStartedProjects).toEqual([]);
});

// Scenario: observation/factory-discovery / Фабрику проекта запустили впервые
test("Фабрику проекта запустили впервые", async () => {
  const home = createHome(["projects/new-shop/project.yaml"]);
  createPaths(home, ["projects/new-shop/serve/default/"]);
  expect(await readFactoryHome(home)).toMatchObject({
    factories: [{ project: "new-shop", instanceName: "default" }],
    neverStartedProjects: [],
  });
});

test("Папка фабрик без папки projects доступна и пуста", async () => {
  const home = createHome([]);
  expect(await readFactoryHome(home)).toMatchObject({ availability: "available", factories: [] });
});

// Scenario: observation/factory-discovery / Внешний диск отключён
test("Внешний диск отключён: папки места нет", async () => {
  const home = createHome(["projects/weather/serve/default/"]);
  rmSync(home, { recursive: true });
  expect(await readFactoryHome(home)).toMatchObject({ availability: "notFound", factories: [] });
});

// Scenario: observation/factory-discovery / Нет прав на чтение
test("Нет прав на чтение: закрыта папка места", async () => {
  const home = createHome(["projects/weather/serve/default/"]);
  forbidReading(home);
  expect(await readFactoryHome(home)).toMatchObject({ availability: "noAccess", factories: [] });
});

// Scenario: observation/factory-discovery / Одна папка проекта не читается
test("Одна папка проекта не читается", async () => {
  const home = createHome(["projects/bakery/serve/default/", "projects/closed/serve/default/"]);
  forbidReading(join(home, "projects/closed"));
  expect(await readFactoryHome(home)).toMatchObject({
    availability: "available",
    factories: [{ project: "bakery", instanceName: "default" }],
    unreadableFolders: [join(home, "projects/closed")],
  });
});
