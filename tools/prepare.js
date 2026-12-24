// Команду `prepare` вызывает npm: у разработчика после `npm install`, у человека при запуске из GitHub.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { isNodeTooOld } from "../bin/node-version.js";

// На старой версии собирать нечем. Команда запуска сама объяснит человеку, что нужно обновить Node.js.
if (!isNodeTooOld(process.versions.node)) {
  execSync("npm run build", { stdio: "inherit" });
  // Когда npm скачал приложение архивом, папки .git нет и подключать проверки некуда.
  if (existsSync(".git")) {
    execSync("git config core.hooksPath .githooks", { stdio: "inherit" });
    execSync("node tools/texts/write-text-types.ts", { stdio: "inherit" });
  }
}
