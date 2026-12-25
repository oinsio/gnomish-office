import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createHiddenStore } from "./hidden-store.ts";

const home = "/Users/anna/.gnomish";
const oldShop = {
  kind: "factory" as const,
  home,
  project: "old-shop",
  instanceName: "second",
};
const newShop = { kind: "project" as const, home, project: "new-shop" };
const found = {
  factories: [{ home, project: "old-shop", instanceName: "second" }],
  neverStartedProjects: [{ home, project: "new-shop" }],
};

function createComputer(text?: string) {
  const folder = createTemporaryFolder([]);
  onTestFinished(folder.remove);
  const file = join(folder.path, "hidden.json");
  if (text !== undefined) writeFileSync(file, text);
  return { file, folder: folder.path, store: createHiddenStore(file) };
}

// Scenario: observation/hidden-factories / Приложение запустили заново
test("Скрытые фабрика и проект остаются после нового запуска", async () => {
  const { file, store } = createComputer();
  await store.hide(oldShop, found);
  await store.hide(newShop, found);
  expect(await createHiddenStore(file).read()).toEqual({
    hidden: [oldShop, newShop],
    brokenFile: null,
  });
});

// Scenario: observation/hidden-factories / Приложение запустили заново
test("Файла со скрытым нет: ничего не скрыто, и файл не создаётся", async () => {
  const { file, store } = createComputer();
  expect(await store.read()).toEqual({ hidden: [], brokenFile: null });
  expect(await store.reveal(oldShop)).toEqual({ outcome: "accepted" });
  expect(existsSync(file)).toBe(false);
});

const saved = JSON.stringify({ version: 1, factories: [oldShop], projects: [newShop] });

// Scenario: observation/hidden-factories / Файл со скрытым испорчен
test.each([
  ["не JSON", "привет"],
  ["незнакомый номер формата", '{"version":2,"factories":[],"projects":[]}'],
  ["нет списка фабрик", '{"version":1,"projects":[]}'],
  ["нет списка проектов", '{"version":1,"factories":[]}'],
  ["файл пуст", ""],
  ["файл записан наполовину", saved.slice(0, 60)],
])("Файл со скрытым испорчен: %s", async (_case, text) => {
  const { file, store } = createComputer(text);
  expect(await store.read()).toEqual({ hidden: [], brokenFile: file });
  expect(await store.hide(oldShop, found)).toEqual({ outcome: "fileBroken", file });
  expect(await store.reveal(oldShop)).toEqual({ outcome: "fileBroken", file });
  expect(readFileSync(file, "utf8")).toBe(text);
});

// Scenario: observation/hidden-factories / Фабрику скрывают второй раз
test("Две просьбы скрыть одну фабрику приходят одновременно", async () => {
  const { store } = createComputer();
  const answers = await Promise.all([store.hide(oldShop, found), store.hide(oldShop, found)]);
  expect(answers).toEqual([{ outcome: "accepted" }, { outcome: "accepted" }]);
  expect((await store.read()).hidden).toEqual([oldShop]);
});

// Scenario: observation/hidden-factories / Скрывают проект с фабрикой
test("Скрывают проект, которого нет: отказ, скрытое прежнее", async () => {
  const { file, store } = createComputer(saved);
  expect(await store.hide({ ...newShop, project: "ghost" }, found)).toEqual({
    outcome: "refused",
    reason: "notFound",
  });
  expect(readFileSync(file, "utf8")).toBe(saved);
});

// Scenario: observation/hidden-factories / Скрытие не удалось записать
test("Возврат не удалось записать: фабрика остаётся скрытой", async () => {
  const { file, folder, store } = createComputer(saved);
  chmodSync(folder, 0o500);
  onTestFinished(() => chmodSync(folder, 0o700));
  expect(await store.reveal(oldShop)).toEqual({ outcome: "notSaved", file });
  expect((await store.read()).hidden).toEqual([oldShop, newShop]);
});
