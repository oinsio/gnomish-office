import type { Clock } from "../../shared/clock.ts";
import { followTask } from "../../workshop/task-in-progress.ts";
import { createAwaitingWatch } from "../awaiting-tasks/awaiting-watch.ts";
import type { StartBoard } from "../awaiting-tasks/board-run.ts";
import {
  type Factory,
  type FactoryDetails,
  type FactoryList,
  isSameFactory,
  Knowledge,
} from "../contract.ts";
import type { Executables } from "../factory-executable/executables.ts";
import { createJournalsReading } from "../factory-journals/journals-reading.ts";
import { createStatusReading } from "../factory-status/status-reading.ts";
import type { LawStages } from "../law-reading/law-stages.ts";
import type { OpenedStages } from "../law-reading/opened-stages.ts";
import type { createPages } from "../open-pages/open-pages.ts";
import type { Pipelines } from "../pipeline-contract.ts";
import type { PipelineWatch } from "../pipeline-reading/pipeline-watch.ts";
import type { DocumentsWatch } from "../task-documents/documents-watch.ts";
import type { TaskLawsWatch } from "../task-law/task-laws-watch.ts";
import { createDetailsWatch, type DetailsReading } from "./details-watch.ts";

type Surroundings = {
  pages: ReturnType<typeof createPages>;
  executables: Executables;
  startBoard: StartBoard;
  pipelines: PipelineWatch;
  documents: DocumentsWatch;
  laws: Pick<OpenedStages, "followFactories">;
  taskLaws: Pick<TaskLawsWatch, "followFactories">;
  lawStages: Pick<LawStages, "followFactories">;
  clock: Clock;
};

type FactoryReading = DetailsReading["factories"][number];

/** Конвейер этой фабрики. `undefined`, пока он неизвестен. */
function findPipeline(pipelines: Pipelines | undefined, factory: Factory) {
  const about = pipelines?.factories.find((known) => isSameFactory(known.factory, factory));
  return about?.knowledge.state === Knowledge.known ? about.knowledge.pipeline : undefined;
}

/** Пока фабрика не сказала, какие задачи ведёт, забывать нельзя ничего. */
function forgetFinishedWork({ work, tasksInProgress, writtenAt }: FactoryReading) {
  if (!tasksInProgress || !writtenAt) return;
  work.forgetMissing(new Set(tasksInProgress.map(({ taskNumber }) => taskNumber)), writtenAt);
}

/** Сведения о фабрике, которые получит страница. */
function describeFactory(
  read: FactoryReading,
  pipelines: Pipelines | undefined,
): FactoryDetails["factories"][number] {
  const { factory, report, tasksInProgress, slotCount, executable, handedTasks, work } = read;
  const pipeline = findPipeline(pipelines, factory);
  return {
    factory,
    report,
    tasksInProgress:
      tasksInProgress?.map((task) => followTask(task, pipeline, work.of(task.taskNumber))) ?? null,
    slotCount,
    executable,
    handedTasks: handedTasks.map((task) => ({ ...task, handedAt: task.handedAt.toString() })),
  };
}

/** Рассылает страницам сведения о фабриках. Ход этапов в них зависит ещё и от конвейеров. */
function createNews({ details, pipelines }: Surroundings["pages"], observedSince: string) {
  let reading: DetailsReading | undefined;
  let knownPipelines: Pipelines | undefined;

  function tellDetails() {
    if (!reading) return;
    details.publish({
      factories: reading.factories.map((read) => describeFactory(read, knownPipelines)),
      brokenExecutablesFile: reading.brokenFile,
      observedSince,
    });
  }

  function acceptReading(next: DetailsReading) {
    reading = next;
    tellDetails();
  }

  /** Страница узнаёт ход этапов раньше конвейера, иначе проверяющие вошли бы в цех при ней. */
  function acceptPipelines(next: Pipelines) {
    knownPipelines = next;
    tellDetails();
    pipelines.publish(next);
  }

  function forget() {
    reading = undefined;
  }

  return { acceptReading, acceptPipelines, lastReading: () => reading, forget };
}

/** Читает о фабриках, пока есть открытые страницы, и сообщает страницам, что узнало. */
export function createFactoryWatch(surroundings: Surroundings) {
  const { pages, executables, startBoard, pipelines, documents, laws, taskLaws, lawStages, clock } =
    surroundings;
  const awaiting = createAwaitingWatch({ startBoard, clock, tell: pages.awaiting.publish });
  const details = createDetailsWatch(
    { readStatus: createStatusReading(clock), readJournals: createJournalsReading() },
    executables,
    accept,
  );
  const news = createNews(pages, clock.now().toString());
  let factories: readonly Factory[] = [];

  function accept(reading: DetailsReading) {
    reading.factories.forEach(forgetFinishedWork);
    news.acceptReading(reading);
    pipelines.follow(reading.factories);
    documents.followFactories(reading.factories);
    laws.followFactories(reading.factories);
    taskLaws.followFactories(reading.factories);
    lawStages.followFactories(reading.factories);
    followAwaiting();
  }

  /** Говорит, о каких фабриках узнавать задачи. Чаще всего о тех, которые открыты на страницах. */
  function followAwaiting() {
    const reading = news.lastReading();
    if (!reading) return;
    awaiting.follow(
      reading.factories.map((read) => ({
        ...read,
        taskIds: read.tasksInProgress?.map(({ taskNumber }) => taskNumber),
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
    documents.followTasks([]);
    factories = [];
    news.forget();
  }

  return {
    awaiting,
    acceptPipelines: news.acceptPipelines,
    followAwaiting,
    follow,
    /** Перечитывает сведения, не дожидаясь очередной секунды. */
    refresh: () => (pages.hasNone() ? Promise.resolve() : details.follow(factories)),
    stop,
  };
}
