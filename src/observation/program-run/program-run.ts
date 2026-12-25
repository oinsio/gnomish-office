import { type ChildProcess, spawn } from "node:child_process";
import { FolderProblem, folderProblemOf } from "../folder-reading/folder-names.ts";

/** Сколько знаков ответа читаем. Настоящий ответ в сотни раз короче. */
const longestOutput = 5_000_000;
/** Сколько программа может завершаться сама, прежде чем её оборвут. */
const usualGraceMs = 2000;
/** Приложение должно завершиться за 2 секунды, поэтому при выходе ждёт программу меньше обычного. */
export const graceAtExitMs = 1000;

/** Чем кончился запуск программы. */
export const RunEnd = {
  exited: "exited",
  /** Такой программы нет. */
  missing: "missing",
  notStarted: "notStarted",
  tooLong: "tooLong",
} as const;
export type ProgramRun =
  | { end: typeof RunEnd.exited; code: number | null; output: string; errors: string }
  | { end: typeof RunEnd.missing }
  | { end: typeof RunEnd.notStarted; message: string }
  | { end: typeof RunEnd.tooLong };

export type StartedProgram = {
  run: Promise<ProgramRun>;
  /** Просит программу завершиться, а потом обрывает её. Ждёт, пока она исчезнет. */
  stop: (graceMs?: number) => Promise<void>;
};

export type ProgramSettings = {
  folder: string;
  environment: NodeJS.ProcessEnv;
  /** Что программа прочитает на входе. */
  input?: string;
  /** Как понимать байты ответа. В `latin1` каждый байт становится одним знаком и не теряется. */
  encoding?: "utf8" | "latin1";
};

/** Программа могла запустить другие, поэтому сигнал получает вся её группа. */
function signalGroup({ pid }: ChildProcess, signal: NodeJS.Signals) {
  if (pid === undefined) return;
  try {
    process.kill(-pid, signal);
  } catch {
    // Группа уже завершилась, останавливать некого.
  }
}

function describeFailure(error: unknown): ProgramRun {
  if (folderProblemOf(error) === FolderProblem.notFound) return { end: RunEnd.missing };
  return { end: RunEnd.notStarted, message: String(error) };
}

/** Собирает вывод программы и ждёт её конца. Слишком длинный ответ обрывает. */
function collectRun(child: ChildProcess, encoding: BufferEncoding): Promise<ProgramRun> {
  const { promise, resolve } = Promise.withResolvers<ProgramRun>();
  let output = "";
  let errors = "";
  child.stdout?.setEncoding(encoding).on("data", (chunk: string) => {
    output += chunk;
    if (output.length <= longestOutput) return;
    resolve({ end: RunEnd.tooLong });
    signalGroup(child, "SIGKILL");
  });
  child.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
    if (errors.length < longestOutput) errors += chunk;
  });
  child.on("error", (error) => resolve(describeFailure(error)));
  child.on("close", (code) => resolve({ end: RunEnd.exited, code, output, errors }));
  return promise;
}

/** Запускает программу без оболочки, поэтому путь или слово не могут стать частью другой команды. */
export function startProgram(
  program: string,
  words: readonly string[],
  { folder, environment, input = "", encoding = "utf8" }: ProgramSettings,
): StartedProgram {
  let child: ChildProcess;
  try {
    child = spawn(program, words, {
      cwd: folder,
      env: environment,
      stdio: [input ? "pipe" : "ignore", "pipe", "pipe"],
      detached: true,
    });
  } catch (error) {
    // О части отказов система сообщает сразу, например когда файл не похож на программу.
    return { run: Promise.resolve(describeFailure(error)), stop: () => Promise.resolve() };
  }
  const run = collectRun(child, encoding);
  // Программа могла завершиться, не дочитав вход. Чем она кончила, скажет код завершения.
  child.stdin?.on("error", () => undefined);
  child.stdin?.end(input);
  return {
    run,
    async stop(graceMs = usualGraceMs) {
      signalGroup(child, "SIGTERM");
      const forced = setTimeout(() => signalGroup(child, "SIGKILL"), graceMs);
      await run;
      clearTimeout(forced);
    },
  };
}
