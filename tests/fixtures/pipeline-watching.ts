import { onTestFinished, vi } from "vitest";
import type { Factory } from "../../src/observation/contract.ts";
import type { Pipelines } from "../../src/observation/pipeline-contract.ts";
import { createPipelineSource } from "../../src/observation/pipeline-reading/pipeline-source.ts";
import { createPipelineWatch } from "../../src/observation/pipeline-reading/pipeline-watch.ts";
import { factory } from "./factory-lists.ts";
import { createMemoryGit } from "./memory-git.ts";
import { testClock } from "./test-clock.ts";

/** Начало каждого теста сверки. */
export const testStart = Date.parse("2026-01-15T12:00:00Z");

export const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000);

export const bakery = factory("bakery");
export const second = factory("bakery", "second");
export const weather = factory("weather");
export const cloneOf = ({ project }: Factory) => `/code/${project}`;

export const withClone = (about: Factory, clone: string | null = cloneOf(about)) => ({
  factory: about,
  executable: { clones: clone === null ? ["/a", "/b"] : [clone], clone, path: "", location: null },
});
export const withoutClones = (about: Factory) => ({
  factory: about,
  executable: { clones: [], clone: null, path: "", location: null },
});

/** Настройки в памяти. Принимают любой промежуток. */
export function memorySettings(intervalSeconds: number) {
  let seconds = intervalSeconds;

  const read = async () => ({ checkIntervalSeconds: seconds, brokenFile: null });

  async function setCheckInterval(wanted: unknown) {
    seconds = Number(wanted);
    return { outcome: "accepted" as const };
  }

  return { read, setCheckInterval };
}

export function createWatch(intervalSeconds = 60) {
  const git = createMemoryGit();
  const messages: Pipelines[] = [];
  const watch = createPipelineWatch({
    source: createPipelineSource(git),
    settings: memorySettings(intervalSeconds),
    clock: testClock,
    tell: (message) => messages.push(message),
  });
  onTestFinished(watch.stop);

  const knowledgeOf = (about: Factory) =>
    messages.at(-1)?.factories.find((known) => known.factory === about)?.knowledge;

  function stagesOf(about: Factory) {
    const knowledge = knowledgeOf(about);
    return knowledge?.state === "known"
      ? knowledge.pipeline.stages.map(({ name }) => name)
      : knowledge?.state;
  }

  function troubleOf(about: Factory) {
    const knowledge = knowledgeOf(about);
    return knowledge?.state === "unknown" ? knowledge.trouble : knowledge?.state;
  }

  return {
    ...watch,
    git,
    messages,
    knowledgeOf,
    stagesOf,
    troubleOf,
    /** Через сколько секунд после начала теста начиналась каждая сверка клона. */
    checkTimes: (about = bakery) =>
      git.checksIn(cloneOf(about)).map(({ startedAt }) => (startedAt - testStart) / 1000),
  };
}

/** Открыта страница, а у проекта `bakery` конвейер из этапов `specify` и `deliver`. */
export async function openPage(intervalSeconds?: number) {
  const opened = createWatch(intervalSeconds);
  opened.git.commitStages(cloneOf(bakery), ["specify", "deliver"]);
  opened.follow([withClone(bakery)]);
  await pass(1);
  return opened;
}

export const failure = "fatal: bad object HEAD";
export const failed = { reason: "gitFailed", message: failure };
