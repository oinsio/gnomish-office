import { existsSync, readFileSync, rmSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import type { CheckedCapabilities, ProjectScenario } from "./checked-capabilities.ts";
import { runInProject } from "./run-in-project.ts";

type DescribedProject = {
  root: string;
  capabilities: CheckedCapabilities;
  writeToDisk: () => void;
};

type Command = "check-commit" | "check-full" | "check-parts" | "check-push";

/** Замены программ стоят раньше настоящих, поэтому проверки находят их первыми. */
const programFolders = [resolve("tests/fixtures/check-programs"), resolve("node_modules/.bin")];

/**
 * Запуск проверок в пробном проекте и то, что они после себя оставили. Команды проверок настоящие, а
 * программы, которые они вызывают, заменены.
 */
export function createProjectChecks(reportsFolder: string, project: DescribedProject) {
  const runsFile = join(reportsFolder, "runs.txt");
  const executedFile = join(reportsFolder, "executed.json");

  /** Сценарии, которые выполнила каждая часть. */
  const parts: ProjectScenario[][] = [];

  /** Записывает проект на диск и запускает в нём программу. Следы прошлого запуска убирает. */
  function start(program: string, words: string[], extra: NodeJS.ProcessEnv) {
    project.writeToDisk();
    for (const file of [runsFile, executedFile]) rmSync(file, { force: true });
    const { status, stdout, stderr } = runInProject(project.root, program, words, {
      PATH: [...programFolders, process.env.PATH].join(delimiter),
      CHECK_RUNS_FILE: runsFile,
      EXECUTED_FILE: executedFile,
      FAILING_SCENARIOS: project.capabilities.failingScenarios().join("\n"),
      SCENARIO_SECONDS: JSON.stringify(project.capabilities.scenarioSeconds()),
      ...extra,
    });
    return { exitCode: status, output: stdout + stderr };
  }

  const run = (command: Command, extra: NodeJS.ProcessEnv = {}) =>
    start(process.execPath, [resolve(`tools/${command}.ts`)], extra);

  /** Вызывает Git так, что проверка, которую он запустит сам, оставит такие же следы. */
  const callGit = (words: string[], extra: NodeJS.ProcessEnv = {}) => start("git", words, extra);

  /** Запускает только проверку в браузере. */
  const runBrowser = (extra: NodeJS.ProcessEnv) => start("npm", ["run", "check:browser"], extra);

  /** Запускает по очереди все части проверки в браузере. */
  function runParts(total: number) {
    for (let number = 1; number <= total; number++) {
      runBrowser({ PART: `${number}/${total}` });
      parts.push(executedScenarios());
    }
  }

  const executedInParts = () => parts;

  /** Сценарии, которые передали браузеру. */
  function executedScenarios(): ProjectScenario[] {
    if (!existsSync(executedFile)) throw new Error("Проверка в браузере не запускалась");
    return JSON.parse(readFileSync(executedFile, "utf8"));
  }

  /** Программы, которые запустили проверки. */
  function startedPrograms(): string[] {
    if (!existsSync(runsFile)) return [];
    return readFileSync(runsFile, "utf8").trim().split("\n").sort();
  }

  return {
    run,
    callGit,
    runBrowser,
    runParts,
    executedScenarios,
    executedInParts,
    startedPrograms,
  };
}

export type ProjectChecks = ReturnType<typeof createProjectChecks>;
