import type { GitRequest, StartGit } from "../../src/observation/pipeline-reading/git-run.ts";
import type { ProgramRun } from "../../src/observation/program-run/program-run.ts";
import { pipelineFiles, simplePipeline } from "./pipeline-files.ts";

type Commit = { id: string; time: number; files: Map<string, string> };

/** Что лежит в клоне и как в нём отвечает Git. */
type Clone = {
  branches: Map<string, Commit>;
  mainBranch: string | undefined;
  delayMs: number;
  failure: string | undefined;
  /** Что Git напечатает вместо любого ответа. */
  gibberish: string | undefined;
};

type GitRun = GitRequest & { startedAt: number; isStopped: boolean };

const exited = (code: number | null, output = "", errors = ""): ProgramRun => ({
  end: "exited",
  code,
  output,
  errors,
});
const toBytes = (text: string) => Buffer.from(text, "utf8").toString("latin1");

const answers: Record<string, (clone: Clone, request: GitRequest) => ProgramRun> = {
  "symbolic-ref": ({ mainBranch }) =>
    mainBranch ? exited(0, `refs/remotes/origin/${mainBranch}\n`) : exited(1),
  "rev-parse": ({ branches }, { words }) => {
    const name = words.at(-1)?.replace("refs/remotes/origin/", "").replace("^{commit}", "") ?? "";
    const commit = branches.get(name);
    return commit ? exited(0, `${commit.id}\n`) : exited(1);
  },
  log: ({ branches }, { words }) => {
    const commit = [...branches.values()].find(({ id }) => id === words.at(-1));
    return commit ? exited(0, `${commit.time}\n`) : exited(128, "", "fatal: bad object");
  },
  "cat-file": ({ branches }, { input }) => {
    const describe = (line: string) => {
      const [id, path = ""] = line.split(":");
      const text = [...branches.values()].find((commit) => commit.id === id)?.files.get(path);
      if (text === undefined) return `${line} missing\n`;
      const bytes = toBytes(text);
      return `${id} blob ${bytes.length}\n${bytes}\n`;
    };
    return exited(0, input.trimEnd().split("\n").map(describe).join(""));
  },
};

/** Git, который держит клоны в памяти. Он понимает те же команды, что и настоящий, и помнит запуски. */
export function createMemoryGit() {
  const clones = new Map<string, Clone>();
  const runs: GitRun[] = [];
  let commitCount = 0;

  function open(path: string): Clone {
    const clone = clones.get(path) ?? {
      branches: new Map(),
      mainBranch: "main",
      delayMs: 0,
      failure: undefined,
      gibberish: undefined,
    };
    clones.set(path, clone);
    return clone;
  }

  function answer(request: GitRequest): ProgramRun {
    const clone = open(request.clone);
    if (clone.failure !== undefined) return exited(128, "", clone.failure);
    if (clone.gibberish !== undefined) return exited(0, toBytes(clone.gibberish));
    const respond = answers[request.words[0] ?? ""];
    if (!respond) throw new Error(`Git в памяти не знает команды ${request.words[0]}`);
    return respond(clone, request);
  }

  const startGit: StartGit = (request) => {
    const started: GitRun = { ...request, startedAt: Date.now(), isStopped: false };
    runs.push(started);
    const { promise, resolve } = Promise.withResolvers<ProgramRun>();
    // Ответ решается в начале запуска: Git читает хранилище таким, каким застал.
    const reply = answer(request);
    const timer = setTimeout(() => resolve(reply), open(request.clone).delayMs);
    const stop = async () => {
      clearTimeout(timer);
      started.isStopped = true;
      resolve(exited(null));
    };
    return { run: promise, stop };
  };

  function commit(clone: string, files: ReadonlyMap<string, string>, branch = "main"): string {
    commitCount += 1;
    const id = String(commitCount).padStart(40, "0");
    const inFolder = Array.from(files, ([path, text]) => [`.gnomish/${path}`, text] as const);
    // Первый коммит сделан 1 января 2026 года, каждый следующий на день позже.
    const time = Date.parse("2026-01-01T00:00:00Z") / 1000 + (commitCount - 1) * 86_400;
    open(clone).branches.set(branch, { id, time, files: new Map(inFolder) });
    return id;
  }

  return {
    startGit,
    /** Есть ли в клоне хранилище. */
    hasRepository: async (clone: string) => clones.has(clone),
    open,
    commit,
    commitStages: (clone: string, names: readonly string[], branch?: string) =>
      commit(clone, pipelineFiles(simplePipeline(names)), branch),
    removeClone: (clone: string) => clones.delete(clone),
    runs,
    runsIn: (clone: string) => runs.filter((run) => run.clone === clone),
    /** Сколько раз в клоне начиналась сверка. Каждая начинается с вопроса об основной ветке. */
    checksIn: (clone: string) =>
      runs.filter((run) => run.clone === clone && run.words[0] === "symbolic-ref"),
  };
}
