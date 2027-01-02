import { spawnSync } from "node:child_process";

const answerLimitMs = 30_000;
/** Граф импортов этого проекта занимает около мегабайта. */
const longestAnswer = 100_000_000;

/** Причина, по которой программа не дала ответа. */
function describeFailure(program: string, error: NodeJS.ErrnoException, limitMs: number): string {
  if (error.code === "ENOENT") return `программа ${program} не найдена`;
  if (error.code === "ETIMEDOUT") return `программа ${program} не ответила за ${limitMs / 1000} с`;
  return `программа ${program} не запустилась: ${error.message}`;
}

/**
 * Запускает программу и возвращает её ответ. Если ответа нет, ошибка называет причину одной строкой.
 * Текст из `input` программа читает со своего входа.
 */
export function askProgram(
  program: string,
  words: string[],
  { limitMs = answerLimitMs, input = "" }: { limitMs?: number; input?: string } = {},
): string {
  const run = spawnSync(program, words, {
    input,
    encoding: "utf8",
    timeout: limitMs,
    maxBuffer: longestAnswer,
  });
  if (run.error) throw new Error(describeFailure(program, run.error, limitMs));
  if (run.status !== 0) {
    const [firstLine] = run.stderr.trim().split("\n");
    throw new Error(`${program} ${words[0]}: ${firstLine || `код завершения ${run.status}`}`);
  }
  return run.stdout;
}

export const askGit = (...words: string[]) => askProgram("git", words);

/** Пути, которые перечислил Git. Он разделяет их нулевым знаком, которого в самом пути не бывает. */
export const listGitPaths = (command: string, ...words: string[]): string[] =>
  askGit(command, "-z", ...words)
    .split("\0")
    .filter(Boolean);
