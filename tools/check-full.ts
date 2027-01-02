import { existsSync, readFileSync, rmSync } from "node:fs";
import { findFailed, resultsFile } from "./change-selection/browser-results.ts";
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

const failed = existsSync(resultsFile)
  ? findFailed(JSON.parse(readFileSync(resultsFile, "utf8")))
  : [];
process.stdout.write(describeMissed(failed, () => chooseByChange(readBranchChanges)));
