import { existsSync, readFileSync, rmSync } from "node:fs";
import { findFailed, resultsFile } from "./change-selection/browser-results.ts";
import { readBranchChanges } from "./change-selection/changed-files.ts";
import { chooseByChange } from "./change-selection/choose-by-change.ts";
import { describeMissed } from "./change-selection/describe-missed.ts";
import { commitChecks, runInOrder } from "./run-checks.ts";

// Requirement: tooling/check-layers / Полная проверка
// Отчёт прошлого запуска убираем: если до браузера дело не дойдёт, его приняли бы за новый.
rmSync(resultsFile, { force: true });
await runInOrder(commitChecks);

const failed = existsSync(resultsFile)
  ? findFailed(JSON.parse(readFileSync(resultsFile, "utf8")))
  : [];
process.stdout.write(describeMissed(failed, () => chooseByChange(readBranchChanges)));
