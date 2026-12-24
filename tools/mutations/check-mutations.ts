import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";

const paths = process.argv.slice(2);
if (paths.length === 0) {
  throw new Error("Назови файлы или папки: npm run check:mutations -- src/app/connection");
}

const toPatterns = (path: string) =>
  statSync(path).isDirectory() ? [`${path}/**/*.ts`, `${path}/**/*.js`] : [path];
const spoiled = [...paths.flatMap(toPatterns), "!**/*.test.ts", "!**/*.d.ts"].join(",");

const { status } = spawnSync(
  "stryker",
  ["run", "tools/mutations/stryker.config.js", "--mutate", spoiled],
  { stdio: "inherit" },
);
process.exitCode = status ?? 1;
