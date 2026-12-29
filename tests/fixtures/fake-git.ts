import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, delimiter, join, resolve } from "node:path";
import { withoutComputerSettings } from "./git-settings.ts";
import { isAlive } from "./running-process.ts";

const longerThanTest = "600";
const runFile = /^\d+\.run$/;

function isRunnable(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/** Настоящая программа `git` этого компьютера. */
export function findRealGit(): string {
  const found = (process.env.PATH ?? "")
    .split(delimiter)
    .map((folder) => join(folder, "git"))
    .find(isRunnable);
  if (!found) throw new Error("Для тестов нужна программа git");
  return found;
}

/**
 * Программа `git`, которая записывает свои запуски и по просьбе теста отказывает. Всё, что она
 * записывает, лежит в папке `folder`, а не в клоне.
 */
export function createFakeGit(folder: string) {
  const runsFolder = join(folder, "runs");
  const answersFolder = join(folder, "answers");
  mkdirSync(runsFolder, { recursive: true });
  mkdirSync(answersFolder, { recursive: true });

  const answerFile = (realFolder: string, part: string) =>
    join(answersFolder, `${realFolder.replaceAll("/", "_")}.${part}`);
  const isSlow = (realFolder: string) => existsSync(answerFile(realFolder, "delay"));

  /** Все запуски по порядку: папка, слова, вход, время начала и номер процесса. */
  const allRuns = () =>
    readdirSync(runsFolder)
      .filter((name) => runFile.test(name))
      .map((name) => join(runsFolder, name))
      .sort((first, second) => statSync(first).mtimeMs - statSync(second).mtimeMs)
      .map((file) => {
        const [runFolder = "", ...words] = readFileSync(file, "utf8").split("\n").slice(0, -1);
        const pid = Number(basename(file, ".run"));
        const inputFile = join(runsFolder, `${pid}.input`);
        const input = existsSync(inputFile) ? readFileSync(inputFile, "utf8") : "";
        const startedMs = statSync(file).mtimeMs;
        return { folder: runFolder, words, input, startedMs, isAlive: () => isAlive(pid), pid };
      });

  function runsIn(clone: string) {
    if (!existsSync(clone)) return [];
    const real = realpathSync(clone);
    return allRuns().filter((run) => run.folder === real);
  }

  function workAgainIn(clone: string) {
    for (const part of ["error", "delay"])
      rmSync(answerFile(realpathSync(clone), part), { force: true });
  }

  /**
   * Тест обрывает приложение без предупреждения, и молчащий Git остаётся без присмотра. Остальные
   * запуски давно кончились, и их номер мог достаться чужой программе, поэтому их не трогаем.
   */
  function stopRuns() {
    for (const run of allRuns()) {
      if (isSlow(run.folder) && run.isAlive()) process.kill(-run.pid, "SIGKILL");
    }
  }

  return {
    environment: {
      REAL_GIT: findRealGit(),
      GIT_RUNS_FOLDER: runsFolder,
      GIT_ANSWERS_FOLDER: answersFolder,
      ...withoutComputerSettings,
    } satisfies NodeJS.ProcessEnv,
    programFolder: resolve("tests/fixtures/git-program"),
    runsIn,
    failIn: (clone: string, message: string) =>
      writeFileSync(answerFile(realpathSync(clone), "error"), `${message}\n`),
    answerAfter: (clone: string, seconds: number) =>
      writeFileSync(answerFile(realpathSync(clone), "delay"), String(seconds)),
    beSilentIn: (clone: string) =>
      writeFileSync(answerFile(realpathSync(clone), "delay"), longerThanTest),
    /** Git в этой папке отказывает, если среди слов запуска есть это. Остальное он выполняет. */
    refuseIn: (clone: string, word: string) =>
      writeFileSync(answerFile(realpathSync(clone), "refused"), word),
    isSilentIn: (clone: string) => existsSync(clone) && isSlow(realpathSync(clone)),
    workAgainIn,
    stopRuns,
  };
}
