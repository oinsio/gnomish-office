import type { Clock } from "../../shared/clock.ts";
import { createAwaitingWatch } from "../awaiting-tasks/awaiting-watch.ts";
import type { StartBoard } from "../awaiting-tasks/board-run.ts";
import type { Factory, FactoryList } from "../contract.ts";
import type { Executables } from "../factory-executable/executables.ts";
import { createStatusReading } from "../factory-status/status-reading.ts";
import type { createPages } from "../open-pages/open-pages.ts";
import type { PipelineWatch } from "../pipeline-reading/pipeline-watch.ts";
import { createDetailsWatch, type DetailsReading } from "./details-watch.ts";

type Surroundings = {
  pages: ReturnType<typeof createPages>;
  executables: Executables;
  startBoard: StartBoard;
  pipelines: PipelineWatch;
  clock: Clock;
};

/** Читает о фабриках, пока есть открытые страницы, и сообщает страницам, что узнало. */
export function createFactoryWatch(surroundings: Surroundings) {
  const { pages, executables, startBoard, pipelines, clock } = surroundings;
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
    pipelines.follow(reading.factories);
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

  function follow(list: FactoryList) {
    // Сведений о фабриках не будет, а промежуток сверки человек видит и без фабрик.
    if (list.factories.length === 0) pipelines.follow([]);
    if (JSON.stringify(list.factories) === JSON.stringify(factories)) return;
    factories = list.factories;
    void details.follow(factories);
  }

  function stop() {
    details.stop();
    awaiting.stop();
    pipelines.stop();
    factories = [];
    lastReading = undefined;
  }

  return {
    awaiting,
    followAwaiting,
    follow,
    /** Перечитывает сведения, не дожидаясь очередной секунды. */
    refresh: () => (pages.hasNone() ? Promise.resolve() : details.follow(factories)),
    stop,
  };
}
