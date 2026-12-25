import { type ProgramRun, type StartedProgram, startProgram } from "../program-run/program-run.ts";
import type { AskingTarget } from "./awaiting-knowledge.ts";

const logLevel = { GNOMISH_LOG_LEVEL: "WARN" };

/** Чем кончился запуск исполняемого файла. */
export type BoardRun = ProgramRun;
export type StartBoard = (target: AskingTarget) => StartedProgram;

// Requirement: observation/awaiting-tasks / Исполняемый файл запускается только для чтения
// Requirement: observation/awaiting-tasks / Журнал фабрики не засоряется
/** Готовит запуск исполняемого файла фабрики. Он читает трекер и ничего в нём не меняет. */
export const createBoardStart =
  (environment: NodeJS.ProcessEnv): StartBoard =>
  ({ clone, executable }) =>
    startProgram(executable, ["board", "--json", "--limit=1", `--dir=${clone}`], {
      folder: clone,
      environment: { ...environment, ...logLevel },
    });
