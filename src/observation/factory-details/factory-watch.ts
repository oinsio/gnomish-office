import type { Clock } from "../../shared/clock.ts";
import { createAwaitingWatch } from "../awaiting-tasks/awaiting-watch.ts";
import type { StartBoard } from "../awaiting-tasks/board-run.ts";
import type { Factory, FactoryList } from "../contract.ts";
import type { Executables } from "../factory-executable/executables.ts";
import { createStatusReading } from "../factory-status/status-reading.ts";
import type { createPages } from "../open-pages/open-pages.ts";
import { createDetailsWatch, type DetailsReading } from "./details-watch.ts";

type Surroundings = {
  pages: ReturnType<typeof createPages>;
  executables: Executables;
  startBoard: StartBoard;
  clock: Clock;
};

/** Читает о фабриках, пока есть открытые страницы, и сообщает страницам, что узнало. */
export function createFactoryWatch({ pages, executables, startBoard, clock }: Surroundings) {
  const awaiting = createAwaitingWatch({ startBoard, clock, tell: pages.awaiting.publish });
  const details = createDetailsWatch(createStatusReading(clock), executables, accept);
  let factories: readonly Factory[] = [];
  let lastReading: DetailsReading | undefined;

  function accept(reading: DetailsReading) {
    lastReading = reading;
    pages.details.publish({
      factories: reading.factories.map(({ factory, report, executable }) => ({
        factory,
        report,
        executable,
      })),
      brokenExecutablesFile: reading.brokenFile,
    });
    followAwaiting();
  }

  /** Говорит, о каких фабриках узнавать задачи. Чаще всего о тех, которые открыты на страницах. */
  function followAwaiting() {
    if (!lastReading) return;
    awaiting.follow(
      lastReading.factories.map((read) => ({
        ...read,
        isOpen: pages.isOpenSomewhere(read.factory),
      })),
    );
  }

  return {
    awaiting,
    followAwaiting,
    follow(list: FactoryList) {
      if (JSON.stringify(list.factories) === JSON.stringify(factories)) return;
      factories = list.factories;
      void details.follow(factories);
    },
    /** Перечитывает сведения, не дожидаясь очередной секунды. */
    refresh: () => (pages.hasNone() ? Promise.resolve() : details.follow(factories)),
    stop() {
      details.stop();
      awaiting.stop();
      factories = [];
      lastReading = undefined;
    },
  };
}
