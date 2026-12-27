import type { HandedTask } from "../../workshop/handed-task.ts";
import type { Factory } from "../contract.ts";
import { createLogReading } from "../factory-log/log-reading.ts";
import { instanceFolder } from "../folder-reading/factory-home-layout.ts";
import { createLedgerReading } from "../handed-tasks/ledger-reading.ts";
import { createObservedWork, type ObservedWork } from "../observed-work/observed-work.ts";

/** Что прочитано из журнала и текстового журнала фабрики. */
export type JournalsReading = { handedTasks: readonly HandedTask[]; work: ObservedWork };

/** Читает оба журнала фабрик. Наблюдения из них складываются вместе. */
export function createJournalsReading() {
  const works = new Map<string, ObservedWork>();

  function workOf(factory: Factory): ObservedWork {
    const folder = instanceFolder(factory);
    const work = works.get(folder) ?? createObservedWork();
    works.set(folder, work);
    return work;
  }

  const readLedger = createLedgerReading(workOf);
  const readLog = createLogReading(workOf);

  return async (factory: Factory): Promise<JournalsReading> => {
    const [handedTasks] = await Promise.all([readLedger(factory), readLog(factory)]);
    return { handedTasks, work: workOf(factory) };
  };
}
