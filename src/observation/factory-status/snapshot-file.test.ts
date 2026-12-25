import { chmodSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { readSnapshotFile } from "./snapshot-file.ts";

// Scenario: observation/factory-status / Снимок повреждён
// Scenario: observation/factory-status / Снимка нет
test("Снимок запрещено читать, на его месте папка или его нет", async () => {
  const folder = createTemporaryFolder(["closed.json", "folder.json/"]);
  onTestFinished(folder.remove);
  chmodSync(join(folder.path, "closed.json"), 0o000);
  const read = (name: string) => readSnapshotFile(join(folder.path, name));
  expect(await read("closed.json")).toEqual({ status: "unknown", reason: "unreadable" });
  expect(await read("folder.json")).toEqual({ status: "unknown", reason: "unreadable" });
  expect(await read("none.json")).toEqual({ status: "unknown", reason: "noSnapshot" });
});
