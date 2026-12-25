import { chmodSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { checkExecutable } from "./executable-file.ts";

function createClone() {
  const folder = createTemporaryFolder(["gnomish"]);
  onTestFinished(folder.remove);
  const file = join(folder.path, "gnomish");
  chmodSync(file, 0o755);
  return { folder: folder.path, file };
}

// Scenario: observation/factory-executable / Исполняемый файл на месте
test("Исполняемый файл на месте: сам файл и ссылка на него", async () => {
  const { folder, file } = createClone();
  const link = join(folder, "link");
  symlinkSync(file, link);
  expect(await checkExecutable(file)).toBe("found");
  expect(await checkExecutable(link)).toBe("found");
});

// Scenario: observation/factory-executable / Исполняемого файла нет
test("Исполняемого файла нет: по пути папка, пусто или файл вместо папки", async () => {
  const { folder, file } = createClone();
  expect(await checkExecutable(folder)).toBe("missing");
  expect(await checkExecutable(`${folder}/none`)).toBe("missing");
  expect(await checkExecutable(`${file}/inside`)).toBe("missing");
});

// Scenario: observation/factory-executable / Файл нельзя запускать
test("Файл нельзя запускать: нет права на запуск", async () => {
  const { file } = createClone();
  chmodSync(file, 0o644);
  expect(await checkExecutable(file)).toBe("notRunnable");
});

// Scenario: observation/factory-executable / Исполняемый файл положили на место
test("Исполняемый файл положили на место: а потом убрали", async () => {
  const { file } = createClone();
  expect(await checkExecutable(file)).toBe("found");
  rmSync(file);
  expect(await checkExecutable(file)).toBe("missing");
});
