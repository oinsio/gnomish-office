import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import type { createMemoryGit } from "../../../tests/fixtures/memory-git.ts";
import { pipelineFiles, simplePipeline } from "../../../tests/fixtures/pipeline-files.ts";
import {
  bakery,
  cloneOf,
  createWatch,
  failure,
  memorySettings,
  pass,
  testStart,
  weather,
  withClone,
} from "../../../tests/fixtures/pipeline-watching.ts";
import { testClock } from "../../../tests/fixtures/test-clock.ts";
import { createPipelineSource } from "./pipeline-source.ts";
import { createPipelineWatch } from "./pipeline-watch.ts";

beforeEach(() => {
  vi.useFakeTimers({ now: testStart });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Повтор после отказа", () => {
  // Scenario: observation/pipeline-reading / Git не отвечает
  // Scenario: observation/pipeline-reading / Git молчит дольше промежутка сверки
  test("Молчит Git одного клона: второй прочитан и сверяется по расписанию", async () => {
    const { git, follow, stagesOf, checkTimes } = createWatch(10);
    git.open(cloneOf(bakery)).delayMs = 3_600_000;
    git.commitStages(cloneOf(weather), ["specify"]);
    follow([withClone(bakery), withClone(weather)]);
    await pass(25);
    expect(stagesOf(weather)).toEqual(["specify"]);
    expect(checkTimes(weather)).toEqual([0, 10, 20]);
  });

  type Git = ReturnType<typeof createMemoryGit>;
  const clone = cloneOf(bakery);
  const spoiledFiles = (change: (files: Map<string, string>) => void) => (git: Git) => {
    const files = pipelineFiles(simplePipeline(["specify", "deliver"]));
    change(files);
    git.commit(clone, files);
  };
  const recommit = (git: Git) => git.commitStages(clone, ["specify", "deliver"]);

  // Scenario: observation/pipeline-reading / Git заработал после отказа
  test.each<[string, (git: Git) => unknown, (git: Git) => unknown]>([
    ["noRepository", () => undefined, recommit],
    [
      "mainBranchUnknown",
      (git) => {
        git.open(clone).mainBranch = undefined;
      },
      (git) => {
        git.open(clone).mainBranch = "main";
        recommit(git);
      },
    ],
    ["branchMissing", (git) => git.open(clone), recommit],
    ["noPipeline", spoiledFiles((files) => files.delete("pipeline.yaml")), recommit],
    ["brokenFile", spoiledFiles((files) => files.set("pipeline.yaml", "[")), recommit],
    ["unnamedFormat", spoiledFiles((files) => files.delete("config.yaml")), recommit],
    [
      "unfamiliarFormat",
      spoiledFiles((files) => files.set("config.yaml", "schemaVersion: 2")),
      recommit,
    ],
    [
      "gitSilent",
      (git) => {
        git.open(clone).delayMs = 3_600_000;
      },
      (git) => {
        git.open(clone).delayMs = 0;
        recommit(git);
      },
    ],
  ])("Причину %s устранили: при ближайшей сверке конвейер прочитан", async (reason, spoil, fix) => {
    const { git, follow, stagesOf, troubleOf } = createWatch();
    spoil(git);
    follow([withClone(bakery)]);
    await pass(31);
    expect(troubleOf(bakery)).toMatchObject({ reason });
    fix(git);
    await pass(30);
    expect(stagesOf(bakery)).toEqual(["specify", "deliver"]);
  });

  // Scenario: observation/pipeline-reading / Git заработал после отказа
  test("Причина отказа сменилась: показана причина последней попытки", async () => {
    const { git, follow, troubleOf } = createWatch();
    git.open(clone).failure = failure;
    follow([withClone(bakery)]);
    await pass(1);
    git.removeClone(clone);
    await pass(60);
    expect(troubleOf(bakery)).toEqual({ reason: "noRepository", path: clone });
  });

  // Scenario: observation/pipeline-reading / Git отказывает раз за разом
  test("Ошибка в файле этапа при прежнем коммите: чтение повторяется, причина прежняя", async () => {
    const { git, follow, troubleOf } = createWatch();
    spoiledFiles((files) => files.set("stages/specify/stage.yaml", "["))(git);
    follow([withClone(bakery)]);
    await pass(121);
    const readings = git.runs.filter(({ input }) => input.includes("stage.yaml"));
    expect(readings).toHaveLength(3);
    expect(troubleOf(bakery)).toMatchObject({ reason: "brokenFile" });
  });

  // Scenario: observation/pipeline-reading / Git отказывает раз за разом
  test("Последнюю страницу закрыли при неизвестном конвейере: попытки прекращаются", async () => {
    const { git, follow, stop, checkTimes } = createWatch();
    git.open(clone).failure = failure;
    follow([withClone(bakery)]);
    await pass(61);
    stop();
    await pass(300);
    expect(checkTimes()).toEqual([0, 60]);
  });

  test("Приложение завершается, пока Git молчит дольше промежутка: новая сверка не начинается", async () => {
    const { git, follow, stopPrograms, checkTimes } = createWatch(10);
    git.open(cloneOf(bakery)).delayMs = 3_600_000;
    follow([withClone(bakery)]);
    await pass(25);
    await stopPrograms();
    await pass(1);
    expect(checkTimes()).toEqual([0]);
    expect(git.runs.map(({ isStopped }) => isStopped)).toEqual([true]);
  });

  test("Молчащий Git не останавливается: новая сверка его ждёт, а отказ уже показан", async () => {
    const { git, messages } = createWatch(10);
    const startGit = vi.fn(() => ({
      run: new Promise<never>(() => undefined),
      stop: () => new Promise<void>(() => undefined),
    }));
    git.open(clone);
    const watch = createPipelineWatch({
      source: createPipelineSource({ ...git, startGit }),
      settings: memorySettings(10),
      clock: testClock,
      tell: (message) => messages.push(message),
    });
    onTestFinished(watch.stop);
    watch.follow([withClone(bakery)]);
    await pass(100);
    expect(startGit).toHaveBeenCalledOnce();
    expect(messages.at(-1)?.factories[0]?.knowledge).toEqual({
      state: "unknown",
      trouble: { reason: "gitSilent" },
    });
  });
});
