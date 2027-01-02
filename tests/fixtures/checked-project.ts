import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createCheckedCapabilities } from "./checked-capabilities.ts";
import { type CheckedFiles, createCheckedFiles } from "./checked-files.ts";
import { createProjectChecks } from "./project-checks.ts";
import { runInProject } from "./run-in-project.ts";
import { createTemporaryFolder } from "./temporary-folder.ts";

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

function runGit(root: string, ...words: string[]) {
  const { status, stderr } = runInProject(root, "git", words);
  if (status !== 0) throw new Error(`git ${words.join(" ")}\n${stderr}`);
}

/** Создаёт хранилище с такой историей и вносит правку. */
function applyEdit(root: string, history: History, edit: () => void) {
  const git = (...words: string[]) => runGit(root, ...words);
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
 * Правки агента. Пока проекта нет на диске, они ждут `applyAll`, потому что сценарий может дополнить
 * исходный проект уже после того, как назвал правку. Потом каждая правка вносится сразу.
 */
function createAgentEdits(root: string, files: CheckedFiles) {
  const waiting: (() => void)[] = [];
  let isOnDisk = false;
  const onDisk = (path: string) => join(root, path);

  function perform(change: () => void) {
    if (isOnDisk) change();
    else waiting.push(change);
  }

  function edit(path: string, change = (text: string) => `${text}\n`) {
    files.add(path);
    perform(() => writeFileSync(onDisk(path), change(readFileSync(onDisk(path), "utf8"))));
  }
  function create(path: string, text: string) {
    perform(() => {
      mkdirSync(dirname(onDisk(path)), { recursive: true });
      writeFileSync(onDisk(path), text);
    });
  }
  function rename(from: string, to: string) {
    perform(() => renameSync(onDisk(from), onDisk(to)));
  }
  function remove(path: string) {
    perform(() => rmSync(onDisk(path)));
  }
  /** Записывает коммитом только этот файл. */
  function commit(path: string) {
    runGit(root, "add", path);
    runGit(root, "commit", "--quiet", "--message", "Правка", "--", path);
  }
  /** Отменяет последний коммит. Файлы на диске остаются прежними. */
  function undoCommit() {
    runGit(root, "reset", "--quiet", "--soft", "HEAD~1");
  }
  function applyAll() {
    for (const change of waiting) change();
    isOnDisk = true;
  }

  return { edit, create, rename, remove, commit, undoCommit, applyAll };
}

/**
 * Маленький проект с хранилищем Git, в котором агент запускает проверки. Сначала тест описывает
 * проект через `files`, `capabilities`, `history` и `agent`, потом запускает проверку через `checks`.
 */
export function createCheckedProject() {
  const folder = createTemporaryFolder(["project/"]);
  const root = join(folder.path, "project");
  const files = createCheckedFiles();
  const capabilities = createCheckedCapabilities(files);
  const agent = createAgentEdits(root, files);
  const history: History = {
    hasRepository: true,
    hasCommit: true,
    mainBranch: "main",
    isInBranch: false,
    isDownloaded: false,
  };

  let isWritten = false;

  /** Создаёт проект перед первым запуском проверки. Следующие запуски видят то, что осталось на диске. */
  function writeToDisk() {
    if (isWritten) return;
    isWritten = true;
    files.writeTo(root);
    applyEdit(root, history, agent.applyAll);
  }
  const checks = createProjectChecks(folder.path, { root, capabilities, writeToDisk });

  return { root, files, capabilities, history, agent, checks, destroy: folder.remove };
}

export type CheckedProject = ReturnType<typeof createCheckedProject>;
