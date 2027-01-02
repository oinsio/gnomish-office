import { existsSync, readFileSync, rmSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import type { CheckedCapabilities, ProjectScenario } from "./checked-capabilities.ts";
import { runInProject } from "./run-in-project.ts";

type DescribedProject = {
  root: string;
  capabilities: CheckedCapabilities;
  writeToDisk: () => void;
};

/** Замены программ стоят раньше настоящих, поэтому проверки находят их первыми. */
const programFolders = [resolve("tests/fixtures/check-programs"), resolve("node_modules/.bin")];

/**
 * Запуск проверок в пробном проекте и то, что они после себя оставили. Команды проверок настоящие, а
 * программы, которые они вызывают, заменены.
 */
export function createProjectChecks(reportsFolder: string, project: DescribedProject) {
  const runsFile = join(reportsFolder, "runs.txt");
  const executedFile = join(reportsFolder, "executed.json");

  /** Записывает проект на диск и запускает в нём проверку. Следы прошлого запуска убирает. */
  function run(command: "check-commit" | "check-full", extra: NodeJS.ProcessEnv = {}) {
    project.writeToDisk();
    for (const file of [runsFile, executedFile]) rmSync(file, { force: true });
    const script = resolve(`tools/${command}.ts`);
    const { status, stdout, stderr } = runInProject(project.root, process.execPath, [script], {
      PATH: [...programFolders, process.env.PATH].join(delimiter),
      CHECK_RUNS_FILE: runsFile,
      EXECUTED_FILE: executedFile,
      FAILING_SCENARIOS: project.capabilities.failingScenarios().join("\n"),
      SCENARIO_SECONDS: JSON.stringify(project.capabilities.scenarioSeconds()),
      ...extra,
    });
    return { exitCode: status, output: stdout + stderr };
  }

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

  return { run, executedScenarios, startedPrograms };
}
