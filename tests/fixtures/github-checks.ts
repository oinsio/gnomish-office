import { spawnSync } from "node:child_process";

type Step = { if?: string; run?: string; with?: unknown; env?: unknown };

type Job = {
  name: string;
  if?: string;
  needs?: string[];
  strategy?: { matrix: { part: number[] } };
  steps: Step[];
};

/** Настройка проверок на GitHub: её текст и то, что из него прочитано. */
export type GithubChecks = {
  text: string;
  settings?: { on: unknown; jobs: Record<string, Job> };
};

/** Задание, которое выполняет эту команду, и его имя в настройке. */
export function findJob({ settings }: GithubChecks, command: string): [name: string, job: Job] {
  const found = Object.entries(settings?.jobs ?? {}).find(([, { steps }]) =>
    steps.some(({ run }) => run === command),
  );
  if (!found) throw new Error(`На GitHub не выполняется ${command}`);
  return found;
}

/** Например: `${{ needs.scenarios.result }}`. */
const resultOfJob = /\$\{\{ needs\.([\w-]+)\.result \}\}/g;

/** Выполняет последний шаг задания так, будто другие задания кончились с этими итогами. */
export function finishAfter(job: Job, results: Record<string, string>): number | null {
  const script = job.steps.at(-1)?.run ?? "";
  const filled = script.replaceAll(resultOfJob, (_, name: string) => results[name] ?? "");
  return spawnSync("bash", ["-e", "-c", filled]).status;
}
