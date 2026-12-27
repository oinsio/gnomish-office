import type { Factory } from "../contract.ts";
import { logFile } from "../folder-reading/factory-home-layout.ts";
import { followFile, orNothing } from "../folder-reading/followed-file.ts";
import { rememberReading } from "../folder-reading/limited-reading.ts";
import type { ObservedWork } from "../observed-work/observed-work.ts";
import { translateLogLine } from "./log-format.ts";

/** Сколько последних байт журнала читать при запуске. */
const tailBytes = 5_000_000;

// Requirement: observation/factory-log / Текстового журнала нет
// Requirement: observation/factory-log / Журнал начат заново
// Requirement: observation/factory-log / Свежесть сведений из текстового журнала
// Requirement: observation/factory-log / Большой текстовый журнал
/** Узнаёт из текстового журнала фабрики, что происходит с задачами. */
export function createLogReading(workOf: (factory: Factory) => ObservedWork) {
  const logs = new Map<string, () => Promise<void>>();
  const read = rememberReading(async (path: string) => {
    const reading = logs.get(path);
    if (reading) await orNothing(reading());
  }, undefined);

  return (factory: Factory): Promise<void> => {
    const path = logFile(factory);
    if (!logs.has(path)) {
      const work = workOf(factory);
      const acceptLine = (line: string) => {
        const observation = translateLogLine(line);
        if (observation) work.accept(observation);
      };
      logs.set(path, followFile(path, acceptLine, tailBytes));
    }
    return read(path);
  };
}
