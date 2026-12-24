import { spawn } from "node:child_process";

export type Check = { name: string; command: string };

type CheckResult = Check & { passed: boolean; output: string; seconds: number };

function runCheck(check: Check): Promise<CheckResult> {
  const startedAt = performance.now();
  return new Promise((resolve) => {
    const child = spawn(check.command, { shell: true, env: { ...process.env, FORCE_COLOR: "1" } });
    let output = "";
    child.stdout.on("data", (chunk) => {
      output += chunk;
    });
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.on("close", (code) => {
      const seconds = (performance.now() - startedAt) / 1000;
      resolve({ ...check, passed: code === 0, output, seconds });
    });
  });
}

/** Запускает проверки одновременно, показывает вывод упавших и говорит, все ли прошли. */
export async function runTogether(checks: Check[]): Promise<boolean> {
  const results = await Promise.all(checks.map(runCheck));
  for (const { name, passed, output, seconds } of results) {
    process.stdout.write(`${passed ? "✓" : "✗"} ${name}, ${seconds.toFixed(1)} с\n`);
    if (!passed) process.stdout.write(`${output}\n`);
  }
  return results.every(({ passed }) => passed);
}

/** Выполняет группы проверок по очереди и останавливается на первой группе с ошибкой. */
export async function runInOrder(groups: Check[][]): Promise<void> {
  const startedAt = performance.now();
  for (const group of groups) {
    if (!(await runTogether(group))) {
      process.exitCode = 1;
      break;
    }
  }
  const seconds = (performance.now() - startedAt) / 1000;
  process.stdout.write(`Всего ${seconds.toFixed(1)} с\n`);
}

export const quickChecks: Check[] = [
  { name: "Оформление и пределы кода", command: "biome check --error-on-warnings" },
  { name: "Типы", command: "node tools/texts/write-text-types.ts && tsc" },
  { name: "Быстрые тесты", command: "vitest run --project fast" },
];
