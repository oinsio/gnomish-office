import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { StartGit } from "../git/git-run.ts";
import { lawFileWishSchema } from "../law-contract.ts";
import { createLawSource } from "./law-source.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const commit = "0123456789012345678901234567890123456789";

// Scenario: observation/law-reading / Git отказал при чтении текстов
test("Git не отвечает 30 секунд, и его запуск остановлен", async () => {
  const stop = vi.fn(async () => undefined);
  const startGit: StartGit = () => ({ run: new Promise(() => {}), stop });
  const source = createLawSource({ startGit, hasRepository: async () => true });
  const texts = source.readTexts({ clone: "/code/bakery", commit }, ["rules.md", "../README.md"]);
  await vi.advanceTimersByTimeAsync(31_000);
  expect(await texts).toEqual(
    new Map([
      ["rules.md", { state: "unknown", trouble: { reason: "gitSilent" } }],
      ["../README.md", { state: "unknown", trouble: { reason: "outsideLaw" } }],
    ]),
  );
  expect(stop).toHaveBeenCalledOnce();
});

// Scenario: observation/law-reading / Запрос файла вне клона
test.each(["main", "HEAD", "--help", "01234567", `${commit}:notes.md`, `${commit}\n`])(
  "Вместо коммита названо %j",
  (named) => {
    const factory = { home: "/home/anna/.gnomish", project: "bakery", instanceName: "default" };
    const wish = { factory, commit, path: "notes.md" };
    expect(lawFileWishSchema.safeParse(wish).success).toBe(true);
    expect(lawFileWishSchema.safeParse({ ...wish, commit: named }).success).toBe(false);
  },
);
