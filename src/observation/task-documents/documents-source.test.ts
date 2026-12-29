import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { StartGit } from "../git/git-run.ts";
import { createDocumentsSource } from "./documents-source.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Git, который отвечает, что ни своей ветки, ни копии нет, через столько секунд. */
const answerAfter =
  (seconds: number): StartGit =>
  () => {
    const { promise, resolve } = Promise.withResolvers<Awaited<ReturnType<StartGit>["run"]>>();
    const output = "own missing\ncopy missing\n";
    setTimeout(() => resolve({ end: "exited", code: 0, output, errors: "" }), seconds * 1000);
    return { run: promise, stop: async () => undefined };
  };

// Scenario: observation/task-documents / Git не отвечает при чтении документов
test.each([
  [29, { reason: "branchMissing" }],
  [31, { reason: "gitSilent" }],
])("Git отвечает через %i секунд", async (seconds, expected) => {
  const startGit = answerAfter(seconds);
  const readRuns = async () => ({ state: "known" as const, list: [] });
  const source = createDocumentsSource({ startGit, hasRepository: async () => true, readRuns });
  const tip = source.findTip({ clone: "/code/bakery", taskId: "github:anna/bakery#170" });
  await vi.advanceTimersByTimeAsync(32_000);
  expect(await tip).toEqual(expected);
});
