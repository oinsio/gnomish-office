import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { findRealGit } from "./fake-git.ts";
import { agentAsAuthor, withoutComputerSettings } from "./git-settings.ts";
import { writeFiles } from "./write-files.ts";

const git = findRealGit();
/** У каждого следующего коммита своя дата, поэтому и номер у него другой. */
let commitTime = Date.parse("2026-01-14T21:30:00Z") / 1000;
const oneMinute = 60;

const environment: NodeJS.ProcessEnv = { PATH: process.env.PATH, ...withoutComputerSettings };

function run(folder: string, words: string[], input?: string, at?: string): string {
  const env = at ? { ...environment, ...agentAsAuthor, GIT_COMMITTER_DATE: at } : environment;
  const result = spawnSync(git, words, { cwd: folder, env, input, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${words.join(" ")}\n${result.stderr}`);
  return result.stdout.trim();
}

const data = (text: string) => `data ${Buffer.byteLength(text)}\n${text}\n`;

/**
 * Коммит, который стоит перед новым, время нового и его название. Без времени оно берётся по
 * порядку.
 */
type CommitPlace = {
  parent?: string | undefined;
  at?: string | undefined;
  subject?: string | undefined;
};

/** Запись истории ветки: в этот момент копия ветки с сервера перешла на этот коммит. */
export type WrittenMove = { commit: string; at: string };

const noCommit = "0".repeat(40);

/** Строки файла, в котором Git хранит историю ветки, от старой записи к новой. */
const historyLines = (moves: readonly WrittenMove[]) =>
  moves
    .map(({ commit, at }, place) => {
      const before = moves[place - 1]?.commit ?? noCommit;
      const seconds = Math.floor(Date.parse(at) / 1000);
      return `${before} ${commit} Анна <anna@example.com> ${seconds} +0000\tfetch origin: fast-forward\n`;
    })
    .join("");

/** Поток для `git fast-import`: один коммит, в котором лежат ровно эти файлы. */
function commitStream(
  ref: string,
  files: ReadonlyMap<string, string>,
  { parent, at, subject = "Настроить конвейер" }: CommitPlace,
): string {
  commitTime += oneMinute;
  const time = at ? Math.floor(Date.parse(at) / 1000) : commitTime;
  const entries = Array.from(files, ([path, text]) => `M 100644 inline ${path}\n${data(text)}`);
  return [
    `commit ${ref}\n`,
    `committer Анна <anna@example.com> ${time} +0300\n`,
    data(subject),
    ...(parent ? [`from ${parent}\n`] : []),
    "deleteall\n",
    ...entries,
    "\n",
  ].join("");
}

/** Настоящее хранилище Git в папке `folder`. Копия основной ветки проекта в нём называется `mainBranch`. */
export function createGitClone(folder: string, mainBranch = "main") {
  mkdirSync(folder, { recursive: true });
  run(folder, ["init", "--quiet", `--initial-branch=${mainBranch}`]);

  const write = (ref: string, files: ReadonlyMap<string, string>, place: CommitPlace = {}) =>
    run(folder, ["fast-import", "--quiet", "--force"], commitStream(ref, files, place));

  const lastCommitOf = (ref: string) =>
    run(folder, ["for-each-ref", "--format=%(objectname)", ref]) || undefined;

  return {
    folder,
    /** Записывает коммит в копию ветки, которую клон получил от общего хранилища. */
    commitTo: (branch: string, files: ReadonlyMap<string, string>) =>
      write(`refs/remotes/origin/${branch}`, files),
    commitToLocal: (branch: string, files: ReadonlyMap<string, string>) =>
      write(`refs/heads/${branch}`, files),
    /** Записывает коммит поверх последнего. Ветка названа полностью: `refs/heads/main`. */
    addCommit: (ref: string, files: ReadonlyMap<string, string>, at?: string, subject?: string) =>
      write(ref, files, { parent: lastCommitOf(ref), at, subject }),
    /** Последний коммит ветки. Она названа полностью: `refs/aside/previous`. */
    lastCommitOf,
    /** Заменяет историю копии ветки с сервера этими записями, от старой к новой. */
    writeHistory(branch: string, moves: readonly WrittenMove[]) {
      const file = join(folder, ".git/logs/refs/remotes/origin", branch);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, historyLines(moves));
    },
    /** Скачивает ветки из другого хранилища, как это делает фабрика. В истории остаётся это время. */
    fetchFrom: (server: string, at: string) =>
      run(
        folder,
        ["fetch", "--quiet", server, "+refs/heads/*:refs/remotes/origin/*"],
        undefined,
        at,
      ),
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
    /** Убирает ветку целиком. Она названа полностью: `refs/heads/main`. */
    removeRef: (ref: string) => run(folder, ["update-ref", "-d", ref]),
    commitOf: (branch: string) => run(folder, ["rev-parse", `refs/remotes/origin/${branch}`]),
    /** Правит файлы в рабочей папке клона, но коммита не делает. */
    writeFiles: (files: ReadonlyMap<string, string>) => writeFiles(folder, files),
    removeRepository: () => rmSync(join(folder, ".git"), { recursive: true }),
    remove: () => rmSync(folder, { recursive: true }),
    isPresent: () => existsSync(join(folder, ".git")),
  };
}

export type GitClone = ReturnType<typeof createGitClone>;
