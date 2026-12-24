import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { editFile, linkedProjectFiles } from "../fixtures/linked-project.ts";
import { createTemporaryFolder } from "../fixtures/temporary-folder.ts";

const program = resolve("tools/requirement-links/check-links.ts");

/** Например: `src/launch.ts:3`, а под ним две строки с отступом. */
const printedProblem = /^(\S+):(\d+)\n {2}(.+)\n {2}Как исправить: (.+)$/gm;

/** Настройки Git этого компьютера не должны влиять на временный репозиторий. */
const gitEnvironment: NodeJS.ProcessEnv = {
  PATH: process.env.PATH,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Агент",
  GIT_AUTHOR_EMAIL: "agent@example.com",
  GIT_COMMITTER_NAME: "Агент",
  GIT_COMMITTER_EMAIL: "agent@example.com",
};

export const changeFile = (change: string, file: string) => `openspec/changes/${change}/${file}`;
export const changeSpec = (change: string, capability: string) =>
  changeFile(change, `specs/${capability}/spec.md`);
export const readySpec = (capability: string) => `openspec/specs/${capability}/spec.md`;

/** Ошибки из вывода программы. */
const problemsIn = (output: string) =>
  [...output.matchAll(printedProblem)].map(([, file = "", line, message = "", advice = ""]) => ({
    file,
    line: Number(line),
    message,
    advice,
  }));

/** Временный проект, на котором запускается проверка связей. */
export function createLinkedProject() {
  const folder = createTemporaryFolder();
  const files = linkedProjectFiles();
  const forbidden: string[] = [];
  let last: { exitCode: number | null; output: string; lastedMs: number } | undefined;

  function write() {
    for (const [path, text] of files) {
      mkdirSync(dirname(join(folder.path, path)), { recursive: true });
      writeFileSync(join(folder.path, path), text);
    }
    for (const path of forbidden) chmodSync(join(folder.path, path), 0o000);
  }

  const execute = (command: string, words: string[]) =>
    spawnSync(command, words, { cwd: folder.path, encoding: "utf8", env: gitEnvironment });

  function run(command: string, words: string[]) {
    const startedAt = performance.now();
    const result = execute(command, words);
    const lastedMs = performance.now() - startedAt;
    last = { exitCode: result.status, output: result.stdout + result.stderr, lastedMs };
  }

  return {
    files,
    edit: (path: string, change: (text: string) => string) => editFile(files, path, change),
    forbidReading: (path: string) => forbidden.push(path),
    check() {
      write();
      run(process.execPath, [program]);
    },
    /** Делает коммит в новом репозитории, где перед коммитом запускается проверка связей. */
    commit() {
      write();
      run("git", ["init", "--quiet"]);
      const hook = join(folder.path, ".git/hooks/pre-commit");
      mkdirSync(dirname(hook), { recursive: true });
      writeFileSync(hook, `#!/bin/sh\nexec "${process.execPath}" "${program}"\n`, { mode: 0o755 });
      run("git", ["add", "--all"]);
      run("git", ["commit", "--message", "Добавить колокольчик"]);
    },
    /** Сколько коммитов в репозитории. Без первого коммита Git отвечает пустой строкой. */
    countCommits() {
      const log = execute("git", ["rev-list", "--all"]);
      if (log.status !== 0) throw new Error(log.stderr);
      return log.stdout.split("\n").filter(Boolean).length;
    },
    lastRun() {
      if (!last) throw new Error("Проверку связей ещё не запускали");
      return { ...last, problems: problemsIn(last.output) };
    },
    remove: folder.remove,
  };
}

export type LinkedProject = ReturnType<typeof createLinkedProject>;
