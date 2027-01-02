import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Стоит на месте списка, когда нужны все сценарии. Пустой список значит, что не нужен ни один. */
export const allScenarios = "all";
/** Полные названия нужных сценариев. */
export type NeededScenarios = string[] | typeof allScenarios;

/** В этой переменной проверка называет файл со сценариями, которые нужно выполнить. */
const listVariable = "SCENARIOS_FILE";
/** Сам список в переменную окружения не помещается: в Linux она вмещает 128 килобайт. */
const listFile = ".features-gen/chosen-scenarios.json";

/** Передаёт программе, которая готовит сценарии для браузера, полные названия выбранных. */
export function passToBrowser(scenarios: string[]) {
  mkdirSync(dirname(listFile), { recursive: true });
  writeFileSync(listFile, JSON.stringify(scenarios));
  process.env[listVariable] = listFile;
}

/** Полные названия выбранных сценариев. Если никто не выбирал, нужны все, и списка нет. */
export function readPassed(): Set<string> | undefined {
  const file = process.env[listVariable];
  return file ? new Set(JSON.parse(readFileSync(file, "utf8"))) : undefined;
}
