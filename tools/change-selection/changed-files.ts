import { askGit } from "./run-program.ts";

export type ChangedFile = { path: string; isDeleted: boolean };

/** Правка: с какого коммита она началась и какие файлы с тех пор другие. */
export type Edit = { since: string; files: ChangedFile[] };

/** Например: `изменён package.json`. */
export const describeChange = ({ path, isDeleted }: ChangedFile): string =>
  `${isDeleted ? "удалён" : "изменён"} ${path}`;

export const mainBranch = "main";
/**
 * Сначала берём копию ветки из общего хранилища: в своей могут лежать коммиты, которых там ещё нет, и
 * никто их не проверял.
 */
const mainRefs = [`refs/remotes/origin/${mainBranch}`, `refs/heads/${mainBranch}`];
/** Этой буквой Git отмечает удалённый файл. */
const deleted = "D";

/** Например: `M\0src/bell/bell.ts\0`. Нулевым знаком Git отделяет буквы и пути друг от друга. */
const changeRecord = /([A-Z])\0([^\0]+)\0/g;

const readRecords = (answer: string): ChangedFile[] =>
  [...answer.matchAll(changeRecord)].map(([, letter, path = ""]) => ({
    path,
    isDeleted: letter === deleted,
  }));

/** Файлы на диске, которые отличаются от коммита. Прежний путь переименованного файла считается удалённым. */
export function readEditSince(since: string): Edit {
  const changed = readRecords(askGit("diff", "--name-status", "--no-renames", "-z", since, "--"));
  const added = askGit("ls-files", "--others", "--exclude-standard", "-z")
    .split("\0")
    .filter(Boolean);
  return { since, files: [...changed, ...added.map((path) => ({ path, isDeleted: false }))] };
}

/** Правка, которая войдёт в следующий коммит: и подготовленная, и нет. */
export const readUncommitted = (): Edit => readEditSince("HEAD");

const branchExists = (ref: string) => askGit("for-each-ref", ref) !== "";

/** Коммит, в котором текущая ветка отошла от `main`. */
export function findBranchStart(): string {
  if (askGit("rev-parse", "--abbrev-ref", "HEAD").trim() === mainBranch) {
    throw new Error(`проверяется сама ветка ${mainBranch}`);
  }
  const main = mainRefs.find(branchExists);
  if (!main) throw new Error(`нет ветки ${mainBranch}`);
  return askGit("merge-base", main, "HEAD").trim();
}

/** Правка всей ветки относительно `main`. */
export const readBranchEdit = (): Edit => readEditSince(findBranchStart());
