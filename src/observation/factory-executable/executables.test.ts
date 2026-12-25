import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import type { Factory } from "../contract.ts";
import { createExecutables } from "./executables.ts";

function createComputer() {
  const folder = createTemporaryFolder([".gnomish/projects/bakery/serve/default/"]);
  onTestFinished(() => {
    chmodSync(at(".gnomish-office"), 0o700);
    folder.remove();
  });
  const at = (path: string) => join(folder.path, path);
  mkdirSync(at(".gnomish-office"));
  const factory: Factory = { home: at(".gnomish"), project: "bakery", instanceName: "default" };
  const file = at(".gnomish-office/factory-executables.json");
  const open = () => createExecutables({ homeFolder: folder.path, executablesFile: file });
  const describe = async (executables = open()) => {
    const { choices } = await executables.readChoices();
    return executables.describe(factory, choices);
  };
  const register = (...clones: string[]) => {
    const lines = clones.map((clone) => `  '${clone}': '/code/${clone}'\n`);
    writeFileSync(at(".gnomish/projects/bakery/project.yaml"), `clones:\n${lines.join("")}`);
  };
  register("bakery", "runner");
  return { at, factory, file, open, describe, register };
}

const usualPath = ".gnomish/factory/gnomish";

// Scenario: observation/factory-executable / Клон и исполняемый файл после нового запуска
test("Клон и исполняемый файл после нового запуска: записан только клон, потом и путь", async () => {
  const { factory, open, describe } = createComputer();
  expect(await open().chooseClone(factory, "/code/runner")).toEqual({ outcome: "changed" });
  expect(await describe()).toMatchObject({ clone: "/code/runner", path: usualPath });
  expect(await open().choosePath(factory, "gnomish")).toEqual({ outcome: "changed" });
  expect(await describe()).toEqual({
    clones: ["/code/bakery", "/code/runner"],
    clone: "/code/runner",
    path: "gnomish",
    location: { path: "/code/runner/gnomish", presence: "missing" },
  });
});

// Scenario: observation/factory-executable / Клон и исполняемый файл после нового запуска
test("Клон и исполняемый файл после нового запуска: записан только путь, а файла ещё не было", async () => {
  const { factory, open, describe } = createComputer();
  expect((await open().readChoices()).brokenFile).toBeNull();
  await open().choosePath(factory, "/opt/gnomish");
  expect(await describe()).toMatchObject({
    clone: null,
    path: "/opt/gnomish",
    location: { path: "/opt/gnomish", presence: "missing" },
  });
});

// Scenario: observation/factory-executable / Путь по умолчанию
test("Путь по умолчанию: клон не выбран, поэтому полного пути нет", async () => {
  expect(await createComputer().describe()).toMatchObject({ path: usualPath, location: null });
});

// Scenario: observation/factory-executable / Файл с клонами и исполняемыми файлами испорчен
test("Запись о фабрике, которой больше нет, остаётся в файле и ничему не мешает", async () => {
  const { factory, file, open, describe } = createComputer();
  const gone = { factory: { ...factory, project: "gone" }, clone: "/code/gone" };
  writeFileSync(file, JSON.stringify({ version: 1, factories: [gone] }));
  await open().chooseClone(factory, "/code/bakery");
  expect(await describe()).toMatchObject({ clone: "/code/bakery" });
  expect(JSON.parse(readFileSync(file, "utf8")).factories).toContainEqual(gone);
});

// Scenario: observation/factory-executable / Файл с клонами и исполняемыми файлами испорчен
test.each([
  ["не JSON", "{"],
  ["незнакомая версия", '{"version":2,"factories":[]}'],
  ["нет нужного поля", '{"version":1}'],
])("Файл с клонами и исполняемыми файлами испорчен: %s", async (_case, content) => {
  const { factory, file, open, describe, register } = createComputer();
  register("bakery");
  writeFileSync(file, content);
  expect((await open().readChoices()).brokenFile).toBe(file);
  expect(await describe()).toMatchObject({ clone: "/code/bakery", path: usualPath });
  expect(await open().choosePath(factory, "gnomish")).toEqual({ outcome: "fileBroken", file });
  expect(readFileSync(file, "utf8")).toBe(content);
});

// Scenario: observation/factory-executable / Клон не из проекта
test.each(["/code/weather", ""])("Клон не из проекта: «%s»", async (clone) => {
  const { factory, open, describe } = createComputer();
  const refusal = { outcome: "refused", reason: "foreignClone" };
  expect(await open().chooseClone(factory, clone)).toEqual(refusal);
  expect(await describe()).toMatchObject({ clone: null });
});

// Scenario: observation/factory-executable / Клон не удалось сохранить
test("Клон не удалось сохранить: назван файл, а клон прежний", async () => {
  const { at, factory, file, open, describe } = createComputer();
  await open().choosePath(factory, "gnomish");
  const contentBefore = readFileSync(file, "utf8");
  chmodSync(at(".gnomish-office"), 0o500);
  expect(await open().chooseClone(factory, "/code/runner")).toEqual({ outcome: "notSaved", file });
  expect(await describe()).toMatchObject({ clone: null });
  expect(readFileSync(file, "utf8")).toBe(contentBefore);
});

// Scenario: observation/factory-executable / Клон и исполняемый файл после нового запуска
test("Клон и исполняемый файл после нового запуска: прошлая запись прервана на середине", async () => {
  const { factory, file, open, describe } = createComputer();
  await open().choosePath(factory, "gnomish");
  writeFileSync(`${file}.1234.tmp`, '{"version":1,"fact');
  expect(await describe()).toMatchObject({ path: "gnomish" });
});

// Scenario: observation/factory-executable / Файл с клонами и исполняемыми файлами испорчен
test("Файл с клонами и исполняемыми файлами запрещено читать: он считается испорченным", async () => {
  const { factory, file, open } = createComputer();
  await open().choosePath(factory, "gnomish");
  chmodSync(file, 0o000);
  expect(await open().readChoices()).toEqual({ choices: [], brokenFile: file });
});

test("Два изменения сразу: второе не затирает первое", async () => {
  const { factory, open, describe } = createComputer();
  const executables = open();
  await Promise.all([
    executables.chooseClone(factory, "/code/runner"),
    executables.choosePath(factory, "gnomish"),
  ]);
  expect(await describe()).toMatchObject({ clone: "/code/runner", path: "gnomish" });
});
