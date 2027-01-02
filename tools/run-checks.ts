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
async function runTogether(checks: Check[]): Promise<boolean> {
  const results = await Promise.all(checks.map(runCheck));
  for (const { name, passed, output, seconds } of results) {
    process.stdout.write(`${passed ? "✓" : "✗"} ${name}, ${seconds.toFixed(1)} с\n`);
    if (!passed) process.stdout.write(`${output}\n`);
  }
  return results.every(({ passed }) => passed);
}

/**
 * Выполняет группы проверок по очереди и останавливается на первой группе с ошибкой. Говорит, все ли
 * прошли, и от этого же зависит код завершения программы.
 */
export async function runInOrder(groups: Check[][]): Promise<boolean> {
  const startedAt = performance.now();
  let passed = true;
  for (const group of groups) {
    passed = await runTogether(group);
    if (!passed) break;
  }
  if (!passed) process.exitCode = 1;
  const seconds = (performance.now() - startedAt) / 1000;
  process.stdout.write(`Всего ${seconds.toFixed(1)} с\n`);
  return passed;
}

export const quickChecks: Check[] = [
  { name: "Оформление и пределы кода", command: "biome check --error-on-warnings" },
  { name: "Типы", command: "node tools/texts/write-text-types.ts && tsc" },
  { name: "Быстрые тесты", command: "vitest run --project fast" },
];

const firstChecks: Check[] = [
  ...quickChecks,
  { name: "Сборка", command: "npm run build" },
  { name: "Границы контекстов", command: "npm run check:boundaries" },
  { name: "Неиспользуемый код", command: "knip --no-progress --treat-config-hints-as-errors" },
  { name: "Документы OpenSpec", command: "openspec validate --all --strict" },
  { name: "Связи требований", command: "npm run check:links" },
  { name: "Опись моделей", command: "npm run check:models" },
];
// Тщательным тестам и браузеру нужна готовая сборка, поэтому они идут второй группой.
const thoroughTests: Check = { name: "Тщательные тесты", command: "vitest run --project thorough" };
const browserTests: Check = { name: "Тесты в браузере", command: "npm run check:browser" };

/** Всё, кроме браузера. На GitHub его тесты идут отдельно и по частям. */
export const codeChecks: Check[][] = [firstChecks, [thoroughTests]];

// Requirement: tooling/requirement-links / Коммит с ошибкой не проходит
export const commitChecks: Check[][] = [firstChecks, [thoroughTests, browserTests]];
