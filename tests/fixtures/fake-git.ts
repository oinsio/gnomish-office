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

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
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

  /** Все запуски по порядку: папка, слова и номер процесса. */
  const allRuns = () =>
    readdirSync(runsFolder)
      .filter((name) => runFile.test(name))
      .map((name) => join(runsFolder, name))
      .sort((first, second) => statSync(first).mtimeMs - statSync(second).mtimeMs)
      .map((file) => {
        const [runFolder = "", ...words] = readFileSync(file, "utf8").split("\n").slice(0, -1);
        const pid = Number(basename(file, ".run"));
        return { folder: runFolder, words, isAlive: () => isAlive(pid), pid };
      });

  return {
    environment: {
      REAL_GIT: findRealGit(),
      GIT_RUNS_FOLDER: runsFolder,
      GIT_ANSWERS_FOLDER: answersFolder,
      /** Настройки Git этого компьютера не должны влиять на временный. */
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
    } satisfies NodeJS.ProcessEnv,
    programFolder: resolve("tests/fixtures/git-program"),
    runsIn: (clone: string) => {
      if (!existsSync(clone)) return [];
      const real = realpathSync(clone);
      return allRuns().filter((run) => run.folder === real);
    },
    failIn: (clone: string, message: string) =>
      writeFileSync(answerFile(realpathSync(clone), "error"), `${message}\n`),
    answerAfter: (clone: string, seconds: number) =>
      writeFileSync(answerFile(realpathSync(clone), "delay"), String(seconds)),
    beSilentIn: (clone: string) =>
      writeFileSync(answerFile(realpathSync(clone), "delay"), longerThanTest),
    workAgainIn(clone: string) {
      for (const part of ["error", "delay"])
        rmSync(answerFile(realpathSync(clone), part), { force: true });
    },
    /**
     * Тест обрывает приложение без предупреждения, и молчащий Git остаётся без присмотра. Остальные
     * запуски давно кончились, и их номер мог достаться чужой программе, поэтому их не трогаем.
     */
    stopRuns() {
      for (const run of allRuns()) {
        if (isSlow(run.folder) && run.isAlive()) process.kill(-run.pid, "SIGKILL");
      }
    },
  };
}
