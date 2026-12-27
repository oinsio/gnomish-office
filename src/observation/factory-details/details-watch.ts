import type { Factory, FactoryExecutable } from "../contract.ts";
import type { Executables } from "../factory-executable/executables.ts";
import type { JournalsReading } from "../factory-journals/journals-reading.ts";
import type { StatusReading } from "../factory-status/status-reading.ts";
import { readRepeatedly } from "../folder-reading/repeated-reading.ts";

/** Всё, что прочитано о фабриках за один раз. */
export type DetailsReading = {
  factories: (StatusReading &
    JournalsReading & {
      factory: Factory;
      executable: FactoryExecutable;
    })[];
  /** Путь к испорченному файлу с клонами и исполняемыми файлами. */
  brokenFile: string | null;
};

/** Чтение файлов, которые фабрика пишет о себе. */
export type FactoryFilesReading = {
  readStatus: (factory: Factory) => Promise<StatusReading>;
  readJournals: (factory: Factory) => Promise<JournalsReading>;
};

// Requirement: observation/factory-status / Свежесть состояния
// Requirement: observation/factory-status / Повреждённый снимок не мешает остальным
// Requirement: observation/tasks-in-progress / Свежесть задач в работе
/** Раз в секунду читает снимок, оба журнала, клоны и исполняемый файл каждой названной фабрики. */
export function createDetailsWatch(
  { readStatus, readJournals }: FactoryFilesReading,
  executables: Executables,
  accept: (reading: DetailsReading) => void,
) {
  let stopReading = () => {};

  async function readDetails(factories: readonly Factory[]): Promise<DetailsReading> {
    const { choices, brokenFile } = await executables.readChoices();
    const readings = factories.map(async (factory) => {
      const [status, journals, executable] = await Promise.all([
        readStatus(factory),
        readJournals(factory),
        executables.describe(factory, choices),
      ]);
      return { factory, ...status, ...journals, executable };
    });
    return { factories: await Promise.all(readings), brokenFile };
  }

  /** Начинает читать о названных фабриках. Обещание выполняется после первого чтения. */
  function follow(factories: readonly Factory[]): Promise<void> {
    stopReading();
    const { promise: firstReading, resolve } = Promise.withResolvers<void>();
    stopReading = readRepeatedly(async (isStopped) => {
      const reading = await readDetails(factories);
      if (!isStopped()) accept(reading);
      resolve();
    });
    return firstReading;
  }

  return { follow, stop: () => stopReading() };
}
