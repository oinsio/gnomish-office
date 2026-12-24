import { type ChildProcess, spawn } from "node:child_process";
import { FolderProblem, folderProblemOf } from "../folder-reading/folder-names.ts";
import type { AskingTarget } from "./awaiting-knowledge.ts";

/** Сколько знаков ответа читаем. Настоящий ответ в сотни раз короче. */
const longestOutput = 5_000_000;
/** Сколько программа может завершаться сама, прежде чем её оборвут. */
const usualGraceMs = 2000;

const logLevel = { GNOMISH_LOG_LEVEL: "WARN" };

/** Чем кончился запуск исполняемого файла. */
export const RunEnd = {
  exited: "exited",
  /** Файл исчез между проверкой и запуском. */
  missing: "missing",
  notStarted: "notStarted",
  tooLong: "tooLong",
} as const;
export type BoardRun =
  | { end: typeof RunEnd.exited; code: number | null; output: string; errors: string }
  | { end: typeof RunEnd.missing }
  | { end: typeof RunEnd.notStarted; message: string }
  | { end: typeof RunEnd.tooLong };

export type StartedBoard = {
  run: Promise<BoardRun>;
  /** Просит программу завершиться, а потом обрывает её. Ждёт, пока она исчезнет. */
  stop: (graceMs?: number) => Promise<void>;
};
export type StartBoard = (target: AskingTarget) => StartedBoard;

/** Программа могла запустить другие, поэтому сигнал получает вся её группа. */
function signalGroup({ pid }: ChildProcess, signal: NodeJS.Signals) {
  if (pid === undefined) return;
  try {
    process.kill(-pid, signal);
  } catch {
    // Группа уже завершилась, останавливать некого.
  }
}

function describeFailure(error: unknown): BoardRun {
  if (folderProblemOf(error) === FolderProblem.notFound) return { end: RunEnd.missing };
  return { end: RunEnd.notStarted, message: String(error) };
}

/** Собирает вывод программы и ждёт её конца. Слишком длинный ответ обрывает. */
function collectRun(child: ChildProcess): Promise<BoardRun> {
  const { promise, resolve } = Promise.withResolvers<BoardRun>();
  let output = "";
  let errors = "";
  child.stdout?.setEncoding("utf8").on("data", (chunk: string) => {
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

// Requirement: observation/awaiting-tasks / Исполняемый файл запускается только для чтения
// Requirement: observation/awaiting-tasks / Журнал фабрики не засоряется
/** Готовит запуск исполняемого файла фабрики. Он читает трекер и ничего в нём не меняет. */
export const createBoardStart =
  (environment: NodeJS.ProcessEnv): StartBoard =>
  ({ clone, executable }) => {
    let child: ChildProcess;
    try {
      // Без оболочки путь или имя клона не могут стать частью другой команды.
      child = spawn(executable, ["board", "--json", "--limit=1", `--dir=${clone}`], {
        cwd: clone,
        env: { ...environment, ...logLevel },
        stdio: ["ignore", "pipe", "pipe"],
        detached: true,
      });
    } catch (error) {
      // О части отказов система сообщает сразу, например когда файл не похож на программу.
      return { run: Promise.resolve(describeFailure(error)), stop: () => Promise.resolve() };
    }
    const run = collectRun(child);
    return {
      run,
      async stop(graceMs = usualGraceMs) {
        signalGroup(child, "SIGTERM");
        const forced = setTimeout(() => signalGroup(child, "SIGKILL"), graceMs);
        await run;
        clearTimeout(forced);
      },
    };
  };
