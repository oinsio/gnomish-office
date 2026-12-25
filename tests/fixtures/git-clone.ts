import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { findRealGit } from "./fake-git.ts";

const git = findRealGit();
/** У каждого следующего коммита своя дата, поэтому и номер у него другой. */
let commitTime = Date.parse("2026-01-14T21:30:00Z") / 1000;
const oneMinute = 60;

/** Настройки Git этого компьютера не должны влиять на временное хранилище. */
const environment: NodeJS.ProcessEnv = {
  PATH: process.env.PATH,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};

function run(folder: string, words: string[], input?: string): string {
  const result = spawnSync(git, words, { cwd: folder, env: environment, input, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${words.join(" ")}\n${result.stderr}`);
  return result.stdout.trim();
}

const data = (text: string) => `data ${Buffer.byteLength(text)}\n${text}\n`;

/** Поток для `git fast-import`: один коммит, в котором лежат ровно эти файлы. */
function commitStream(ref: string, files: ReadonlyMap<string, string>): string {
  commitTime += oneMinute;
  const entries = Array.from(files, ([path, text]) => `M 100644 inline ${path}\n${data(text)}`);
  return [
    `commit ${ref}\n`,
    `committer Анна <anna@example.com> ${commitTime} +0300\n`,
    data("Настроить конвейер"),
    "deleteall\n",
    ...entries,
    "\n",
  ].join("");
}

/** Настоящее хранилище Git в папке `folder`. Копия основной ветки проекта в нём называется `mainBranch`. */
export function createGitClone(folder: string, mainBranch = "main") {
  mkdirSync(folder, { recursive: true });
  run(folder, ["init", "--quiet", `--initial-branch=${mainBranch}`]);

  const write = (ref: string, files: ReadonlyMap<string, string>) =>
    run(folder, ["fast-import", "--quiet", "--force"], commitStream(ref, files));

  return {
    folder,
    /** Записывает коммит в копию ветки, которую клон получил от общего хранилища. */
    commitTo: (branch: string, files: ReadonlyMap<string, string>) =>
      write(`refs/remotes/origin/${branch}`, files),
    commitToLocal: (branch: string, files: ReadonlyMap<string, string>) =>
      write(`refs/heads/${branch}`, files),
    knowMainBranch: () =>
      run(folder, [
        "symbolic-ref",
        "refs/remotes/origin/HEAD",
        `refs/remotes/origin/${mainBranch}`,
      ]),
    forgetMainBranch: () => run(folder, ["symbolic-ref", "-d", "refs/remotes/origin/HEAD"]),
    standOn(branch: string) {
      run(folder, ["checkout", "--quiet", "--force", branch]);
    },
    commitOf: (branch: string) => run(folder, ["rev-parse", `refs/remotes/origin/${branch}`]),
    writeFiles(files: ReadonlyMap<string, string>) {
      for (const [path, text] of files) {
        mkdirSync(dirname(join(folder, path)), { recursive: true });
        writeFileSync(join(folder, path), text);
      }
    },
    removeRepository: () => rmSync(join(folder, ".git"), { recursive: true }),
    remove: () => rmSync(folder, { recursive: true }),
    isPresent: () => existsSync(join(folder, ".git")),
  };
}

export type GitClone = ReturnType<typeof createGitClone>;
