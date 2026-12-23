import { chmodSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { openFolder } from "./folder-view.ts";

function createComputer(paths: string[]) {
  const { path: root, remove } = createTemporaryFolder(paths);
  onTestFinished(remove);
  return { root, at: (path: string) => join(root, path) };
}

test("Видны папки по алфавиту, в том числе с точкой, а файлов нет", async () => {
  const { root, at } = createComputer(["work/", ".gnomish/", "notes.txt"]);
  symlinkSync(at("work"), at("link"));
  expect(await openFolder(root)).toEqual({
    outcome: "opened",
    path: root,
    parent: join(root, ".."),
    folders: [
      { name: ".gnomish", path: at(".gnomish") },
      { name: "link", path: at("link") },
      { name: "work", path: at("work") },
    ],
  });
});

test("Выше корня диска подняться нельзя", async () => {
  expect(await openFolder("/")).toMatchObject({ outcome: "opened", path: "/", parent: null });
});

// Scenario: observation/search-places / В папку нельзя войти
test("В папку нельзя войти: сняты права на чтение", async () => {
  const { at } = createComputer(["closed/"]);
  chmodSync(at("closed"), 0o000);
  onTestFinished(() => chmodSync(at("closed"), 0o700));
  expect(await openFolder(at("closed"))).toEqual({ outcome: "refused", reason: "noAccess" });
});

test.each([
  ["папки нет", "none", "notFound"],
  ["это файл", "notes.txt", "notAFolder"],
])("В папку нельзя войти: %s", async (_case, path, reason) => {
  const { at } = createComputer(["notes.txt"]);
  expect(await openFolder(at(path))).toEqual({ outcome: "refused", reason });
});

// Scenario: observation/search-places / Папка с ключами не видна
test("Папка с ключами не видна", async () => {
  const { at } = createComputer(["bakery/logs/", "bakery/secrets/", "bakery/serve/"]);
  symlinkSync(at("bakery/secrets"), at("bakery/keys"));
  expect(await openFolder(at("bakery"))).toMatchObject({
    folders: [{ name: "keys" }, { name: "logs" }, { name: "serve" }],
  });
});

// Scenario: observation/search-places / Содержимое папки с ключами запросили напрямую
test.each([
  ["сама папка", "bakery/secrets"],
  ["папка внутри", "bakery/secrets/inner"],
  ["ссылка на папку", "link"],
  ["другие большие буквы", "bakery/SECRETS"],
  ["путь с возвратом", "bakery/logs/../secrets"],
])("Содержимое папки с ключами запросили напрямую: %s", async (_case, path) => {
  const { root, at } = createComputer(["bakery/secrets/inner/", "bakery/logs/"]);
  symlinkSync(at("bakery/secrets"), at("link"));
  expect(await openFolder(`${root}/${path}`)).toEqual({ outcome: "refused", reason: "secrets" });
});
