import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { z } from "zod";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { createApplicationFile } from "./application-file.ts";

test("Файл не удалось заменить: лишних файлов рядом не осталось", async () => {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  const path = join(folder.path, "choice.json");
  // На месте файла стоит папка, поэтому новое содержимое записать можно, а заменить файл нельзя.
  mkdirSync(path);
  const file = createApplicationFile(path, z.string(), "");
  await expect(file.write("bakery")).rejects.toThrow();
  expect(readdirSync(folder.path)).toEqual(["choice.json"]);
});
