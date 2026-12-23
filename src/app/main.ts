import { resolve } from "node:path";
import { launch } from "./launch/launch.ts";
import { readSettings } from "./launch/settings.ts";

// Исходный код лежит в src/app, а сборка в dist/server. Папка пакета в обоих случаях двумя уровнями выше.
// Requirement: app/run-from-github / Запуск из GitHub
await launch(readSettings(process.argv.slice(2)), resolve(import.meta.dirname, "../.."));
