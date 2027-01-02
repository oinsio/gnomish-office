import { rmSync } from "node:fs";
import { readLastRun, resultsFile } from "./browser-results/browser-results.ts";
import { runAndRemember } from "./check-memory/check-memory.ts";
import { describeBrowserRun } from "./describe-browser-run.ts";
import { commitChecks } from "./run-checks.ts";

// Requirement: tooling/check-layers / Полная проверка
// Requirement: tooling/check-memory / Полная проверка выполняется всегда
// Отчёт прошлого запуска убираем: если до браузера дело не дойдёт, его приняли бы за новый.
rmSync(resultsFile, { force: true });
await runAndRemember(commitChecks);
process.stdout.write(describeBrowserRun(readLastRun()));
