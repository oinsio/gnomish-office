import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import { testClock } from "../../../tests/fixtures/test-clock.ts";
import { createStatusReading } from "./status-reading.ts";

test("Время записи снимка известно, только если снимок прочитан", async () => {
  const folder = createTemporaryFolder(["projects/bakery/serve/default/"]);
  onTestFinished(folder.remove);
  const read = createStatusReading(testClock);
  const bakery = { ...factory("bakery"), home: folder.path };
  expect(await read(bakery)).toMatchObject({ writtenAt: null, tasksInProgress: null });
  const snapshot = {
    version: 1,
    writtenAt: "2026-01-15T12:00:00Z",
    intervalSeconds: 30,
    lifecycle: { state: "running" },
    slots: { capacity: 2, entries: [] },
  };
  const file = join(folder.path, "projects/bakery/serve/default/snapshot.json");
  writeFileSync(file, JSON.stringify(snapshot));
  expect(await read(bakery)).toMatchObject({
    writtenAt: "2026-01-15T12:00:00Z",
    tasksInProgress: [],
    slotCount: 2,
  });
});
