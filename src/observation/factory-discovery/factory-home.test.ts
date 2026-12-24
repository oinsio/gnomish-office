import { chmodSync } from "node:fs";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { readFactoryHome } from "./factory-home.ts";

function createHome(paths: string[]): string {
  const folder = createTemporaryFolder(paths);
  onTestFinished(folder.remove);
  return folder.path;
}

function _forbidReading(path: string): void {
  chmodSync(path, 0o000);
  onTestFinished(() => chmodSync(path, 0o700));
}

const instances = async (home: string) =>
  (await readFactoryHome(home)).factories.map((f) => `${f.project}/${f.instanceName}`);

// Scenario: observation/factory-discovery / Посторонние файлы
test("Посторонние файлы: лежат и рядом с проектами", async () => {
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
test.each([["папка serve пуста", ["projects/new-shop/project.yaml", "projects/new-shop/serve/"]]])(
  "Проект настроен, но фабрику не запускали: %s",
  async (_case, paths) => {
    const home = createHome(paths);
    expect(await readFactoryHome(home)).toEqual({
      availability: "available",
      factories: [],
      neverStartedProjects: [{ home, project: "new-shop" }],
      unreadableFolders: [],
    });
  },
);

test("Папка без project.yaml и фабрик не считается проектом", async () => {
  const home = createHome(["projects/drafts/"]);
  expect((await readFactoryHome(home)).neverStartedProjects).toEqual([]);
});

test("Папка фабрик без папки projects доступна и пуста", async () => {
  const home = createHome([]);
  expect(await readFactoryHome(home)).toMatchObject({ availability: "available", factories: [] });
});
