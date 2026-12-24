import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";

const paths = process.argv.slice(2);
if (paths.length === 0) {
  throw new Error("Назови файлы или папки: npm run check:mutations -- src/app/connection");
}

const toPattern = (path: string) => (statSync(path).isDirectory() ? `${path}/**/*.ts` : path);
const spoiled = [...paths.map(toPattern), "!**/*.test.ts", "!**/*.d.ts"].join(",");

const { status } = spawnSync(
  "stryker",
  ["run", "tools/mutations/stryker.config.js", "--mutate", spoiled],
  { stdio: "inherit" },
);
process.exitCode = status ?? 1;
