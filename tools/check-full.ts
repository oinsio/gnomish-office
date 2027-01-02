import { rmSync } from "node:fs";
import { findFailed, readLastRun, resultsFile } from "./browser-results/browser-results.ts";
import { describeStop } from "./browser-results/describe-stop.ts";
import { describeTime } from "./browser-results/describe-time.ts";
import { readBranchChanges } from "./change-selection/changed-files.ts";
import { chooseByChange } from "./change-selection/choose-by-change.ts";
import { describeMissed } from "./change-selection/describe-missed.ts";
import { runAndRemember } from "./check-memory/check-memory.ts";
import { commitChecks } from "./run-checks.ts";

// Requirement: tooling/check-layers / Полная проверка
// Requirement: tooling/check-memory / Полная проверка выполняется всегда
// Отчёт прошлого запуска убираем: если до браузера дело не дойдёт, его приняли бы за новый.
rmSync(resultsFile, { force: true });
await runAndRemember(commitChecks);

const tests = readLastRun();
process.stdout.write(describeMissed(findFailed(tests), () => chooseByChange(readBranchChanges)));
process.stdout.write(describeStop(tests) + describeTime(tests));
