import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, join, resolve } from "node:path";
import { createCheckedFiles } from "./checked-files.ts";
import { createTemporaryFolder } from "./temporary-folder.ts";

type Executed = { capability: string; scenario: string };

const environment: NodeJS.ProcessEnv = {
  ...process.env,
  // Эти переменные относятся к проверке, внутри которой идёт тест.
  CHANGE: undefined,
  TASK: undefined,
  CAPABILITIES: undefined,
  // Настройки Git этого компьютера не должны влиять на временное хранилище.
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Агент",
  GIT_AUTHOR_EMAIL: "agent@example.com",
  GIT_COMMITTER_NAME: "Агент",
  GIT_COMMITTER_EMAIL: "agent@example.com",
};

function runIn(root: string, program: string, words: string[], extra: NodeJS.ProcessEnv = {}) {
  const env = { ...environment, ...extra };
  return spawnSync(program, words, { cwd: root, env, encoding: "utf8" });
}

/** Что было в хранилище Git до правки и куда она попала. */
type History = {
  hasRepository: boolean;
  hasCommit: boolean;
  mainBranch: string;
  /** Правка записана коммитом в отдельной ветке. */
  isInBranch: boolean;
  /** Своей ветки `main` нет, а есть её копия из общего хранилища. Так проект скачивает GitHub. */
  isDownloaded: boolean;
};

/** Создаёт хранилище с такой историей и вносит правку. */
function applyEdit(root: string, history: History, edit: () => void) {
  function git(...words: string[]) {
    const { status, stderr } = runIn(root, "git", words);
    if (status !== 0) throw new Error(`git ${words.join(" ")}\n${stderr}`);
  }
  function commit() {
    git("add", "--all");
    git("commit", "--quiet", "--allow-empty", "--message", "Правка");
  }

  if (!history.hasRepository) return edit();
  git("init", "--quiet", `--initial-branch=${history.mainBranch}`);
  if (history.hasCommit) commit();
  if (history.isInBranch) git("checkout", "--quiet", "-b", "change");
  edit();
  if (history.isInBranch) commit();
  if (history.isDownloaded) {
    git("update-ref", "refs/remotes/origin/main", "main");
    git("checkout", "--quiet", "--detach");
    git("branch", "--quiet", "-D", "main");
  }
}

/**
 * Маленький проект с хранилищем Git, в котором агент запускает проверки. Команды проверок настоящие,
 * а программы, которые они вызывают, заменены.
 */
export function createCheckedProject() {
  const folder = createTemporaryFolder(["project/"]);
  const root = join(folder.path, "project");
  const runsFile = join(folder.path, "runs.txt");
  const executedFile = join(folder.path, "executed.json");
  const files = createCheckedFiles();
  const edits: (() => void)[] = [];
  const failing: string[] = [];
  const history: History = {
    hasRepository: true,
    hasCommit: true,
    mainBranch: "main",
    isInBranch: false,
    isDownloaded: false,
  };

  return {
    root,
    files,
    history,
    /** Правка агента. Она случится после первого коммита. */
    edit(path: string, change = (text: string) => `${text}\n`) {
      files.add(path);
      edits.push(() => {
        const full = join(root, path);
        writeFileSync(full, change(readFileSync(full, "utf8")));
      });
    },
    remove: (path: string) => edits.push(() => rmSync(join(root, path))),
    rename: (from: string, to: string) =>
      edits.push(() => renameSync(join(root, from), join(root, to))),
    create: (path: string, text: string) => edits.push(() => writeFileSync(join(root, path), text)),
    fail(capability: string, scenario: string) {
      files.scenarios.get(capability)?.push(scenario);
      failing.push(`${capability} / ${scenario}`);
    },
    run(command: "check-commit" | "check-full", extra: NodeJS.ProcessEnv = {}) {
      files.writeTo(root);
      applyEdit(root, history, () => {
        for (const edit of edits) edit();
      });
      const programs = [resolve("tests/fixtures/check-programs"), resolve("node_modules/.bin")];
      const result = runIn(root, process.execPath, [resolve(`tools/${command}.ts`)], {
        PATH: [...programs, process.env.PATH].join(delimiter),
        CHECK_RUNS_FILE: runsFile,
        EXECUTED_FILE: executedFile,
        FAILING_SCENARIOS: failing.join("\n"),
        ...extra,
      });
      return { exitCode: result.status, output: result.stdout + result.stderr };
    },
    /** Все сценарии возможностей из готовых спецификаций. */
    allScenarios: (): Executed[] =>
      [...files.scenarios].flatMap(([capability, names]) =>
        names.map((scenario) => ({ capability, scenario })),
      ),
    /** Сценарии, которые передали браузеру. */
    executed(): Executed[] {
      if (!existsSync(executedFile)) throw new Error("Проверка в браузере не запускалась");
      return JSON.parse(readFileSync(executedFile, "utf8"));
    },
    /** Программы, которые запустили проверки. */
    runs: () => readFileSync(runsFile, "utf8").trim().split("\n").sort(),
    destroy: folder.remove,
  };
}

export type CheckedProject = ReturnType<typeof createCheckedProject>;
