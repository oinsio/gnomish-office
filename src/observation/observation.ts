import type { Clock } from "../shared/clock.ts";
import { createApplicationSettings } from "./application-settings/application-settings.ts";
import { createBoardStart } from "./awaiting-tasks/board-run.ts";
import {
  type ExecutableChange,
  ExecutableOutcome,
  ExecutableRefusal,
  type Factory,
  type FactoryList,
  type HiddenRecord,
  isSameFactory,
  type RefreshAnswer,
  RefreshOutcome,
} from "./contract.ts";
import { createDiscovery, type DiscoverySettings, type FactoryDiscovery } from "./discovery.ts";
import type { OpenTask } from "./documents-contract.ts";
import { createFactoryWatch } from "./factory-details/factory-watch.ts";
import { createExecutables, type ExecutablesSettings } from "./factory-executable/executables.ts";
import { createGitStart, hasRepository } from "./git/git-run.ts";
import type { HidingAnswer } from "./hiding-contract.ts";
import type { LawFile, LawFileWish, OpenStage } from "./law-contract.ts";
import { createLawSource } from "./law-reading/law-source.ts";
import { createOpenedStages, type OpenedStages } from "./law-reading/opened-stages.ts";
import { createPages, type Page, type PageListener } from "./open-pages/open-pages.ts";
import type { IntervalAnswer, Pipelines } from "./pipeline-contract.ts";
import { createPipelineSource } from "./pipeline-reading/pipeline-source.ts";
import { createPipelineWatch } from "./pipeline-reading/pipeline-watch.ts";
import { createDocumentsSource } from "./task-documents/documents-source.ts";
import { createDocumentsWatch, type DocumentsWatch } from "./task-documents/documents-watch.ts";

export type { PageListener };

export type ObservationSettings = DiscoverySettings &
  ExecutablesSettings & {
    /** Файл с общими настройками приложения. */
    settingsFile: string;
  };

export type OpenPage = {
  /** Называет фабрику, которая сейчас открыта на странице. */
  showFactory: (factory: Factory | undefined) => void;
  /** Называет задачу, карточка которой сейчас открыта на странице. */
  showTask: (task: OpenTask | undefined) => void;
  /** Называет этап, окно которого сейчас открыто на странице. */
  showStage: (stage: OpenStage | undefined) => void;
  close: () => void;
};

export type Observation = Omit<FactoryDiscovery, "subscribe" | "hide"> & {
  openPage: (listener: PageListener) => OpenPage;
  hide: (record: HiddenRecord) => Promise<HidingAnswer>;
  chooseClone: (factory: Factory, clone: string) => Promise<ExecutableChange>;
  choosePath: (factory: Factory, typed: string) => Promise<ExecutableChange>;
  refreshAwaiting: (factory: Factory) => Promise<RefreshAnswer>;
  /** Просьба приходит снаружи, поэтому вместо числа секунд в ней бывает что угодно. */
  setCheckInterval: (seconds: unknown) => Promise<IntervalAnswer>;
  /** Читает файл, который человек открыл по ссылке из текста закона. */
  readLawFile: (wish: LawFileWish) => Promise<LawFile>;
  /** Останавливает исполняемые файлы и Git, которые ещё не ответили. */
  stopPrograms: () => Promise<void>;
};

const unknownFactory: ExecutableChange = {
  outcome: ExecutableOutcome.refused,
  reason: ExecutableRefusal.unknownFactory,
};

/** Ждёт список фабрик. Если страниц нет, ради него ищет фабрики один раз. */
async function readList(discovery: FactoryDiscovery): Promise<FactoryList> {
  const { promise: firstList, resolve } = Promise.withResolvers<FactoryList>();
  const stop = discovery.subscribe(resolve);
  try {
    return await firstList;
  } finally {
    stop();
  }
}

const includesFactory = ({ factories }: FactoryList, factory: Factory) =>
  factories.some((found) => isSameFactory(found, factory));

/** Наблюдение за конвейерами в настоящем Git. О том, что узнало, говорит функции `tell`. */
const createPipelines = (
  { settingsFile }: ObservationSettings,
  environment: NodeJS.ProcessEnv,
  clock: Clock,
  tell: (pipelines: Pipelines) => void,
) =>
  createPipelineWatch({
    source: createPipelineSource({ startGit: createGitStart(environment), hasRepository }),
    settings: createApplicationSettings(settingsFile),
    clock,
    tell,
  });

/** Открывает страницы. За фабриками наблюдает, только пока открыта хотя бы одна страница. */
function createPageOpening(
  discovery: FactoryDiscovery,
  pages: ReturnType<typeof createPages>,
  watch: ReturnType<typeof createFactoryWatch>,
  { documents, laws }: { documents: DocumentsWatch; laws: OpenedStages },
) {
  let stopDiscovery: (() => void) | undefined;

  function openPage(listener: PageListener): OpenPage {
    const page: Page = {
      listener,
      openFactory: undefined,
      openTask: undefined,
      openStage: undefined,
    };
    const stopList = discovery.subscribe(listener.acceptList);
    pages.add(page);
    stopDiscovery ??= discovery.subscribe(watch.follow);

    function showFactory(factory: Factory | undefined) {
      page.openFactory = factory;
      watch.followAwaiting();
    }

    function showTask(task: OpenTask | undefined) {
      page.openTask = task;
      documents.followTasks(pages.openTasks());
    }

    function showStage(stage: OpenStage | undefined) {
      page.openStage = stage;
      laws.followStages(pages.openStages());
    }

    function close() {
      stopList();
      pages.remove(page);
      documents.followTasks(pages.openTasks());
      laws.followStages(pages.openStages());
      if (pages.hasNone()) stopWatching();
      else watch.followAwaiting();
    }

    return { showFactory, showTask, showStage, close };
  }

  function stopWatching() {
    stopDiscovery?.();
    stopDiscovery = undefined;
    watch.stop();
  }

  return openPage;
}

/** Чтение того, что нужно открытым окнам: документов задач и текстов закона. */
function createOpenedReadings(
  environment: NodeJS.ProcessEnv,
  clock: Clock,
  pages: ReturnType<typeof createPages>,
) {
  const git = { startGit: createGitStart(environment), hasRepository };
  const documents = createDocumentsWatch({
    source: createDocumentsSource(git),
    clock,
    tell: pages.documents.publish,
  });
  const laws = createOpenedStages(createLawSource(git), pages.laws.publish);
  return { documents, laws };
}

/** Всё, что приложение знает о фабриках компьютера и о чём его могут попросить. */
export function createObservation(
  settings: ObservationSettings,
  environment: NodeJS.ProcessEnv,
  clock: Clock,
): Observation {
  const discovery = createDiscovery(settings);
  const pages = createPages();
  const executables = createExecutables(settings);
  const startBoard = createBoardStart(environment);
  const pipelines = createPipelines(settings, environment, clock, (news) =>
    watch.acceptPipelines(news),
  );
  const { documents, laws } = createOpenedReadings(environment, clock, pages);
  const watch = createFactoryWatch({
    pages,
    executables,
    startBoard,
    pipelines,
    documents,
    laws,
    clock,
  });
  const openPage = createPageOpening(discovery, pages, watch, { documents, laws });

  const isFound = async (factory: Factory) => includesFactory(await readList(discovery), factory);

  async function changeExecutable(factory: Factory, change: () => Promise<ExecutableChange>) {
    if (!(await isFound(factory))) return unknownFactory;
    const result = await change();
    if (result.outcome === ExecutableOutcome.changed) await watch.refresh();
    return result;
  }

  async function refreshAwaiting(factory: Factory): Promise<RefreshAnswer> {
    if (!(await isFound(factory))) return { outcome: RefreshOutcome.refused };
    watch.awaiting.askNow(factory);
    return { outcome: RefreshOutcome.asked };
  }

  async function stopPrograms() {
    await Promise.all([
      watch.awaiting.stopPrograms(),
      pipelines.stopPrograms(),
      documents.stopPrograms(),
      laws.stopPrograms(),
    ]);
  }

  return {
    openPage,
    addPlace: discovery.addPlace,
    removePlace: discovery.removePlace,
    openFolder: discovery.openFolder,
    hide: async (record) => discovery.hide(record, await readList(discovery)),
    reveal: discovery.reveal,
    chooseClone: (factory, clone) =>
      changeExecutable(factory, () => executables.chooseClone(factory, clone)),
    choosePath: (factory, typed) =>
      changeExecutable(factory, () => executables.choosePath(factory, typed)),
    refreshAwaiting,
    readLawFile: laws.readFile,
    setCheckInterval: pipelines.setCheckInterval,
    stopPrograms,
  };
}
