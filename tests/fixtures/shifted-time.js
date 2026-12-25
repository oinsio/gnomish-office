import { readFileSync } from "node:fs";

// Загружается раньше приложения и сдвигает его часы на столько миллисекунд, сколько записано в файле.
// Так сценарий задаёт время, а в самом приложении нет кода для тестов.
const file = process.env.TIME_SHIFT_FILE;

function readShift() {
  try {
    return Number(readFileSync(file ?? "", "utf8"));
  } catch {
    return 0;
  }
}

// Часы приложения берут время у Temporal, который есть в самом Node.js.
const { Now } = globalThis.Temporal;
const realNow = Now.instant;
Now.instant = () => realNow().add({ milliseconds: readShift() });
