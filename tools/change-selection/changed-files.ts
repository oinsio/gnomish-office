import type { ChangedFile } from "./choose-capabilities.ts";
import { askProgram } from "./run-program.ts";

const mainBranch = "main";
/** На GitHub ветка `main` известна только как копия из общего хранилища. */
const mainRefs = [`refs/heads/${mainBranch}`, `refs/remotes/origin/${mainBranch}`];
/** Этой буквой Git отмечает удалённый файл. */
const deleted = "D";

const git = (...words: string[]) => askProgram("git", words);

/** Например: `M\0src/bell/bell.ts\0`. Нулевым знаком Git отделяет буквы и пути друг от друга. */
const changeRecord = /([A-Z])\0([^\0]+)\0/g;

const readRecords = (answer: string): ChangedFile[] =>
  [...answer.matchAll(changeRecord)].map(([, letter, path = ""]) => ({
    path,
    isDeleted: letter === deleted,
  }));

/** Файлы на диске, которые отличаются от коммита. Прежний путь переименованного файла считается удалённым. */
function readChangesSince(commit: string): ChangedFile[] {
  const changed = readRecords(git("diff", "--name-status", "--no-renames", "-z", commit, "--"));
  const added = git("ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean);
  return [...changed, ...added.map((path) => ({ path, isDeleted: false }))];
}

/** Правка, которая войдёт в следующий коммит: и подготовленная, и нет. */
export const readUncommitted = (): ChangedFile[] => readChangesSince("HEAD");

const branchExists = (ref: string) => git("for-each-ref", ref) !== "";

/** Правка всей ветки относительно `main`. */
export function readBranchChanges(): ChangedFile[] {
  if (git("rev-parse", "--abbrev-ref", "HEAD").trim() === mainBranch) {
    throw new Error(`проверяется сама ветка ${mainBranch}`);
  }
  const main = mainRefs.find(branchExists);
  if (!main) throw new Error(`нет ветки ${mainBranch}`);
  return readChangesSince(git("merge-base", main, "HEAD").trim());
}
