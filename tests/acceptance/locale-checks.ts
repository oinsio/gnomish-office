import { spawnSync } from "node:child_process";
import { copyWithChanges, type SourceChanges } from "./application-build.ts";

const localeTests = [
  "run",
  "--project",
  "fast",
  "src/ui/interface-language/locale.test.ts",
  "src/scene/catalog/repository-sets.test.ts",
];

/** Проверки, которые агент запускает на копии приложения с файлами языков и наборами из сценария. */
export function createLocaleChecks(changes: SourceChanges) {
  let last: { exitCode: number | null; output: string } | undefined;

  /** Запускает ту часть проверок, которая читает файлы языков и наборы моделей. Все вместе они идут слишком долго. */
  function run() {
    const copy = copyWithChanges(changes);
    const vitest = spawnSync("node_modules/.bin/vitest", localeTests, {
      cwd: copy.root,
      encoding: "utf8",
    });
    copy.remove();
    last = { exitCode: vitest.status, output: `${vitest.stdout}${vitest.stderr}` };
  }

  function lastRun() {
    if (!last) throw new Error("Проверки ещё не запускали");
    return last;
  }

  return { run, lastRun };
}

export type LocaleChecks = ReturnType<typeof createLocaleChecks>;
