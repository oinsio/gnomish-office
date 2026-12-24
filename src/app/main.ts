import { homedir } from "node:os";
import { resolve } from "node:path";
import { launch } from "./launch/launch.ts";

// Исходный код лежит в src/app, а сборка в dist/server. Папка пакета в обоих случаях двумя уровнями выше.
const packageFolder = resolve(import.meta.dirname, "../..");

// Requirement: app/run-from-github / Запуск из GitHub
await launch(
  {
    environment: process.env,
    keys: process.argv.slice(2),
    computer: {
      homeFolder: homedir(),
      systemLanguage: Intl.DateTimeFormat().resolvedOptions().locale,
    },
  },
  packageFolder,
);
