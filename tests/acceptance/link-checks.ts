import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { agentAsAuthor, withoutComputerSettings } from "../fixtures/git-settings.ts";

const program = resolve("tools/requirement-links/check-links.ts");

/** Например: `src/launch.ts:3`, а под ним две строки с отступом. */
const printedProblem = /^(\S+):(\d+)\n {2}(.+)\n {2}Как исправить: (.+)$/gm;

const environment: NodeJS.ProcessEnv = {
  PATH: process.env.PATH,
  ...withoutComputerSettings,
  ...agentAsAuthor,
};

type FinishedRun = { exitCode: number | null; output: string; lastedMs: number };

/** Ошибки из вывода программы. */
const problemsIn = (output: string) =>
  [...output.matchAll(printedProblem)].map(([, file = "", line, message = "", advice = ""]) => ({
    file,
    line: Number(line),
    message,
    advice,
  }));

/** Запуск проверки связей во временном проекте: сразу или через коммит. */
export function createLinkChecks(root: string, writeToDisk: () => void) {
  let last: FinishedRun | undefined;

  const execute = (command: string, words: string[]) =>
    spawnSync(command, words, { cwd: root, encoding: "utf8", env: environment });

  function run(command: string, words: string[]) {
    const startedAt = performance.now();
    const { status, stdout, stderr } = execute(command, words);
    const lastedMs = performance.now() - startedAt;
    last = { exitCode: status, output: stdout + stderr, lastedMs };
  }

  function check() {
    writeToDisk();
    run(process.execPath, [program]);
  }

  function checkBeforeCommit() {
    const hook = join(root, ".git/hooks/pre-commit");
    mkdirSync(dirname(hook), { recursive: true });
    writeFileSync(hook, `#!/bin/sh\nexec "${process.execPath}" "${program}"\n`, { mode: 0o755 });
  }

  /** Делает коммит в новом репозитории, где перед коммитом запускается проверка связей. */
  function commit() {
    writeToDisk();
    run("git", ["init", "--quiet"]);
    checkBeforeCommit();
    run("git", ["add", "--all"]);
    run("git", ["commit", "--message", "Добавить колокольчик"]);
  }

  /** Сколько коммитов в репозитории. Без первого коммита Git отвечает пустой строкой. */
  function countCommits() {
    const log = execute("git", ["rev-list", "--all"]);
    if (log.status !== 0) throw new Error(log.stderr);
    return log.stdout.split("\n").filter(Boolean).length;
  }

  function lastRun() {
    if (!last) throw new Error("Проверку связей ещё не запускали");
    return { ...last, problems: problemsIn(last.output) };
  }

  return { check, commit, countCommits, lastRun };
}
