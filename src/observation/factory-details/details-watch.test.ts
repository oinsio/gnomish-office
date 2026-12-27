import { join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { factory } from "../../../tests/fixtures/factory-lists.ts";
import { createTemporaryFolder } from "../../../tests/fixtures/temporary-folder.ts";
import type { Factory } from "../contract.ts";
import { createExecutables } from "../factory-executable/executables.ts";
import type { StatusReading } from "../factory-status/status-reading.ts";
import { createObservedWork } from "../observed-work/observed-work.ts";
import { createDetailsWatch } from "./details-watch.ts";

const status: StatusReading = {
  report: { status: "unknown", reason: "noSnapshot" },
  tasksInProgress: null,
  slotCount: null,
  writtenAt: null,
};

test("Список фабрик сменился, пока шло чтение: о прежних фабриках не сообщают", async () => {
  const folder = createTemporaryFolder();
  onTestFinished(folder.remove);
  const executables = createExecutables({
    homeFolder: folder.path,
    executablesFile: join(folder.path, "executables.json"),
  });
  const slow = Promise.withResolvers<StatusReading>();
  const [bakery, weather] = [factory("bakery"), factory("weather")];
  const readStatus = async (about: Factory) => (about === bakery ? slow.promise : status);
  const readJournals = async () => ({ handedTasks: [], work: createObservedWork() });
  const told: string[][] = [];
  const watch = createDetailsWatch({ readStatus, readJournals }, executables, ({ factories }) =>
    told.push(factories.map((read) => read.factory.project)),
  );
  onTestFinished(watch.stop);
  const firstReading = watch.follow([bakery]);
  await watch.follow([weather]);
  slow.resolve(status);
  await firstReading;
  expect(told).toEqual([["weather"]]);
});
