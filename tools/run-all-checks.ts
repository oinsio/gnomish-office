import { rmSync } from "node:fs";
import {
  type BrowserTest,
  findFailed,
  readLastRun,
  resultsFile,
} from "./browser-results/browser-results.ts";
import { describeStop } from "./browser-results/describe-stop.ts";
import { describeTime } from "./browser-results/describe-time.ts";
import { readBranchChanges } from "./change-selection/changed-files.ts";
import { chooseByChange } from "./change-selection/choose-by-change.ts";
import { describeMissed } from "./change-selection/describe-missed.ts";
import { runAndRemember } from "./check-memory/check-memory.ts";
import { commitChecks } from "./run-checks.ts";

/** Всё, что стоит сказать о тестах в браузере, которые выполнились целиком или по частям. */
export const describeBrowserRun = (tests: BrowserTest[]): string =>
  describeMissed(findFailed(tests), () => chooseByChange(readBranchChanges)) +
  describeStop(tests) +
  describeTime(tests);

/** Выполняет все проверки и рассказывает о тестах в браузере. Без списка выполняет все сценарии. */
export async function runAllChecks(scenarios?: string[]): Promise<void> {
  // Отчёт прошлого запуска убираем: если до браузера дело не дойдёт, его приняли бы за новый.
  rmSync(resultsFile, { force: true });
  await runAndRemember(commitChecks, scenarios);
  process.stdout.write(describeBrowserRun(readLastRun()));
}
