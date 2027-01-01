import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../tests/fixtures/temporary-folder.ts";
import { loadFiles } from "./load-files.ts";

function createProject(paths: string[]) {
  const { path, remove } = createTemporaryFolder(paths);
  onTestFinished(remove);
  return path;
}

test("Читаются документы, код и тесты, а образцы с нарочными ошибками нет", () => {
  const root = createProject([
    "openspec/specs/app/launch/spec.md",
    "bin/launch.js",
    "models/build/packing.ts",
    "src/ui/office.tsx",
    "tests/launch.test.ts",
    "tests/fixtures/broken.test.ts",
    "tools/check.ts",
    "docs/prd.md",
  ]);
  writeFileSync(join(root, "tools/check.ts"), "check();\n");
  const { files, unreadable } = loadFiles(root);
  expect(unreadable).toEqual([]);
  expect([...files.keys()].sort()).toEqual([
    "bin/launch.js",
    "models/build/packing.ts",
    "openspec/specs/app/launch/spec.md",
    "src/ui/office.tsx",
    "tests/launch.test.ts",
    "tools/check.ts",
  ]);
  expect(files.get("tools/check.ts")).toBe("check();\n");
});

// Scenario: tooling/requirement-links / Файл нельзя прочитать
test("Файл нельзя прочитать: запрещена целая папка изменения", () => {
  const root = createProject(["openspec/changes/add-bell/proposal.md"]);
  const closed = join(root, "openspec/changes/add-bell");
  chmodSync(closed, 0o000);
  onTestFinished(() => chmodSync(closed, 0o700));
  expect(loadFiles(root).unreadable).toMatchObject([
    { file: "openspec/changes/add-bell", line: 1, message: "Не удалось прочитать: EACCES." },
  ]);
});
