import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { readProjectClones } from "./project-clones.ts";

function writeProjectFile(content: string): string {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  const file = join(folder.path, "project.yaml");
  writeFileSync(file, content);
  return file;
}

// Scenario: observation/factory-executable / У проекта один клон
test("У проекта один клон: образец настоящего файла с комментариями и кавычками", async () => {
  expect(await readProjectClones("tests/fixtures/factory-files/project.yaml")).toEqual([
    "/Users/anna/code/bakery",
    "/Users/anna/code/bakery-runner",
  ]);
});

// Scenario: observation/factory-executable / У проекта один клон
test("У проекта один клон: в пути есть пробел и двоеточие", async () => {
  const file = writeProjectFile(`clones:\n  "bakery": "/Users/anna/my code: new/bakery"\n`);
  expect(await readProjectClones(file)).toEqual(["/Users/anna/my code: new/bakery"]);
});

// Scenario: observation/factory-executable / У проекта нет клонов
test.each([
  ["файл пуст", ""],
  ["раздела нет", "factory:\n  bindings:\n    default: host\n"],
  ["раздел пуст", "clones:\nfactory:\n"],
  ["раздел не похож на список клонов", "clones: 5\n"],
  ["файл не разбирается", "clones: [\n"],
  ["файл ссылается на то, чего нет", "clones:\n  a: *b\n"],
])("У проекта нет клонов: %s", async (_case, content) => {
  expect(await readProjectClones(writeProjectFile(content))).toEqual([]);
});

// Scenario: observation/factory-executable / У проекта нет клонов
test("У проекта нет клонов: файла нет или его запрещено читать", async () => {
  const closed = writeProjectFile("clones:\n  a: /a\n");
  chmodSync(closed, 0o000);
  expect(await readProjectClones(closed)).toEqual([]);
  expect(await readProjectClones(`${closed}.none`)).toEqual([]);
});
