import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createCheckedCapabilities } from "./checked-capabilities.ts";
import { type CheckedFiles, createCheckedFiles } from "./checked-files.ts";
import { createProjectChecks } from "./project-checks.ts";
import { runGit } from "./run-in-project.ts";
import { addCommit, branchName, createSharedRepository } from "./shared-repository.ts";
import { createTemporaryFolder } from "./temporary-folder.ts";

/** Что было в хранилище Git до правки и куда она попала. */
type History = {
  hasRepository: boolean;
  hasCommit: boolean;
  mainBranch: string;
  /** Файлы, изменённые в отдельной ветке. Каждая правка записана своим коммитом. */
  changedInBranch: string[];
  /** Своей ветки `main` нет, а есть её копия из общего хранилища. Так проект скачивает GitHub. */
  isDownloaded: boolean;
  /** Ветки, в которых записана другая работа. */
  otherBranches: string[];
};

const describePhraseCode = (phrase: string) =>
  [
    'import { createBdd } from "playwright-bdd";',
    "const { Given } = createBdd();",
    `Given("${phrase}", () => undefined);`,
    "",
  ].join("\n");

/** Правка, от которой меняется только размер файла. */
const addLine = (text: string) => `${text}\n`;

/** Создаёт хранилище с такой историей и вносит незаписанную правку. */
function applyEdit(root: string, history: History, edit: () => void) {
  const git = (...words: string[]) => runGit(root, ...words);
  function commit() {
    git("add", "--all");
    git("commit", "--quiet", "--allow-empty", "--message", "Правка");
  }

  if (!history.hasRepository) return edit();
  git("init", "--quiet", `--initial-branch=${history.mainBranch}`);
  if (history.hasCommit) commit();
  if (history.changedInBranch.length > 0) git("checkout", "--quiet", "-b", branchName);
  for (const path of history.changedInBranch) {
    writeFileSync(join(root, path), addLine(readFileSync(join(root, path), "utf8")));
    commit();
  }
  for (const branch of history.otherBranches) git("branch", branch, addCommit(root, "main"));
  if (history.isDownloaded) {
    git("update-ref", "refs/remotes/origin/main", "main");
    git("checkout", "--quiet", "--detach");
    git("branch", "--quiet", "-D", "main");
  }
  edit();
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

  function edit(path: string, change = addLine) {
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
  /** Меняет в файле один кусок текста. Если его там нет, правка не состоялась, и тест об этом узнает. */
  function replace(path: string, from: string, to: string) {
    edit(path, (text) => {
      if (!text.includes(from)) throw new Error(`В ${path} нет текста «${from}»`);
      return text.replace(from, to);
    });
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

  return { edit, replace, create, rename, remove, commit, undoCommit, applyAll };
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
    changedInBranch: [],
    isDownloaded: false,
    otherBranches: [],
  };

  /** Меняет файл в отдельной ветке и записывает правку коммитом. */
  function editInBranch(path: string) {
    files.add(path);
    history.changedInBranch.push(path);
  }

  /**
   * Кладёт код фразы в файл. Код берёт библиотеку, поэтому ссылка на неё лежит рядом с проектом. В
   * самом проекте она показывала бы на библиотеки нашего, и сценарий мог бы их изменить.
   */
  function addPhraseCode(phrase: string, path: string) {
    files.put(path, describePhraseCode(phrase));
    const libraries = join(folder.path, "node_modules");
    if (!existsSync(libraries)) symlinkSync(resolve("node_modules"), libraries);
  }

  let isWritten = false;

  /** Создаёт проект перед первым запуском проверки. Следующие запуски видят то, что осталось на диске. */
  function writeToDisk() {
    if (isWritten) return;
    isWritten = true;
    files.writeTo(root);
    applyEdit(root, history, agent.applyAll);
  }
  const checks = createProjectChecks(folder.path, { root, capabilities, writeToDisk });
  const shared = createSharedRepository(folder.path, { root, checks, writeToDisk });

  return {
    root,
    files,
    capabilities,
    history,
    editInBranch,
    addPhraseCode,
    agent,
    checks,
    shared,
    destroy: folder.remove,
  };
}

export type CheckedProject = ReturnType<typeof createCheckedProject>;
