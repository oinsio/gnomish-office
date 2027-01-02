import { spawnSync } from "node:child_process";
import { agentAsAuthor, withoutComputerSettings } from "./git-settings.ts";

const environment: NodeJS.ProcessEnv = {
  ...process.env,
  // Эти переменные относятся к проверке, внутри которой идёт тест.
  CHANGE: undefined,
  TASK: undefined,
  SCENARIOS_FILE: undefined,
  GITHUB_ACTIONS: undefined,
  PART: undefined,
  ...withoutComputerSettings,
  ...agentAsAuthor,
};

/** Запускает программу в пробном проекте. Настройки Git этого компьютера на неё не влияют. */
export function runInProject(
  root: string,
  program: string,
  words: string[],
  extra: NodeJS.ProcessEnv = {},
) {
  const env = { ...environment, ...extra };
  return spawnSync(program, words, { cwd: root, env, encoding: "utf8" });
}
