import { stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { late, within } from "../folder-reading/deadline.ts";
import { GitTrouble } from "../git-contract.ts";
import {
  graceAtExitMs,
  type ProgramRun,
  RunEnd,
  type StartedProgram,
  startProgram,
} from "../program-run/program-run.ts";

/** Сколько ждать ответа Git. */
export const gitLimitMs = 30_000;
const longestMessage = 500;

const gitProgram = "git";
const repositoryFolder = ".git";

/** Git в папке `clone` получает эти слова и этот вход. Пустой вход значит, что читать ему нечего. */
export type GitRequest = { clone: string; words: readonly string[]; input: string };
export type StartGit = (request: GitRequest) => StartedProgram;

/** Чем ответил Git, который завершился сам. */
export type GitAnswer = { code: number | null; output: string; errors: string };

/** Git не создаёт служебных файлов, ничего не спрашивает и не скачивает недостающее из сети. */
const carefully = { GIT_OPTIONAL_LOCKS: "0", GIT_TERMINAL_PROMPT: "0", GIT_NO_LAZY_FETCH: "1" };

// Requirement: observation/pipeline-reading / Клон остаётся нетронутым
/** Готовит запуск программы `git` в папке клона. */
export const createGitStart =
  (environment: NodeJS.ProcessEnv): StartGit =>
  ({ clone, words, input }) =>
    startProgram(gitProgram, words, {
      folder: clone,
      environment: {
        ...environment,
        ...carefully,
        // Хранилище ищем только в самом клоне, а не в папках над ним и не там, где скажет окружение.
        GIT_CEILING_DIRECTORIES: dirname(clone),
        GIT_DIR: undefined,
        GIT_WORK_TREE: undefined,
      },
      input,
      // Git называет размер файла в байтах, поэтому ни один байт нельзя потерять.
      encoding: "latin1",
    });

/** Есть ли по пути клона хранилище. У дополнительной рабочей папки `.git` это файл. */
export const hasRepository = (clone: string): Promise<boolean> =>
  stat(join(clone, repositoryFolder)).then(
    () => true,
    () => false,
  );

/** Git отказал. Из его сообщения показываем первую непустую строку. */
export function describeGitFailure(message: string): GitTrouble {
  const line = message.split("\n").find((candidate) => candidate.trim() !== "") ?? "";
  const letters = [...line.trim()].slice(0, longestMessage);
  return { reason: GitTrouble.gitFailed, message: letters.join("") };
}

function toAnswer(run: ProgramRun): GitAnswer | GitTrouble {
  switch (run.end) {
    case RunEnd.exited:
      return run;
    case RunEnd.missing:
      return { reason: GitTrouble.gitMissing };
    case RunEnd.notStarted:
      return describeGitFailure(run.message);
    case RunEnd.tooLong:
      return { reason: GitTrouble.gitFailed, message: "" };
  }
}

// Requirement: observation/pipeline-reading / Отказ Git
/** Запускает Git, ждёт его не дольше предела и помнит запуски, которые ещё не кончились. */
export function createGitRuns(startGit: StartGit) {
  const running = new Map<StartedProgram, string>();

  /** `reader` называет того, кто потом спросит, остановились ли его запуски. */
  async function run(request: GitRequest, reader: string): Promise<GitAnswer | GitTrouble> {
    const program = startGit(request);
    running.set(program, reader);
    void program.run.then(() => running.delete(program));
    const finished = await within(gitLimitMs, program.run);
    if (finished !== late) return toAnswer(finished);
    // Об отказе говорим сразу, а останавливается программа своим чередом.
    void program.stop();
    return { reason: GitTrouble.gitSilent };
  }

  /** Ждёт, пока у этого читателя не останется работающих запусков. */
  async function whenStopped(reader: string): Promise<void> {
    const programs = [...running].filter(([, owner]) => owner === reader);
    await Promise.all(programs.map(([program]) => program.run));
  }

  async function stopAll(): Promise<void> {
    await Promise.all([...running.keys()].map((program) => program.stop(graceAtExitMs)));
  }

  return { run, whenStopped, stopAll };
}
export type GitRuns = ReturnType<typeof createGitRuns>;
