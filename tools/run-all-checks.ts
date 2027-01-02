import { rmSync } from "node:fs";
import { readLastRun, resultsFile } from "./browser-results/browser-results.ts";
import { describeRun } from "./browser-results/describe-run.ts";
import { runAndRemember } from "./check-memory/check-memory.ts";
import { commitChecks } from "./run-checks.ts";
import type { NeededScenarios } from "./scenarios/chosen-scenarios.ts";

/** Выполняет все проверки, а из сценариев только нужные, и рассказывает о тестах в браузере. */
export async function runAllChecks(needed: NeededScenarios): Promise<void> {
  // Отчёт прошлого запуска убираем: если до браузера дело не дойдёт, его приняли бы за новый.
  rmSync(resultsFile, { force: true });
  await runAndRemember(commitChecks, needed);
  process.stdout.write(describeRun(readLastRun()));
}
