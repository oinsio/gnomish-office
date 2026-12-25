import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const shiftedTime = pathToFileURL(resolve("tests/fixtures/shifted-time.js")).href;

/** Переводит часы приложения. Величина перевода лежит в файле `file`, и приложение читает его само. */
export function createClockShift(file: string) {
  return {
    /** С этим окружением нужно запустить приложение. */
    environment: { NODE_OPTIONS: `--import=${shiftedTime}`, TIME_SHIFT_FILE: file },
    /** Работающее приложение видит новое время сразу. */
    shiftBy: (milliseconds: number) => writeFileSync(file, String(milliseconds)),
  };
}
