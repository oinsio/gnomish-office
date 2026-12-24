import type { Clock } from "../shared/clock.ts";
import { createBoardStart } from "./awaiting-tasks/board-run.ts";
import {
  type ExecutableChange,
  ExecutableOutcome,
  ExecutableRefusal,
  type Factory,
  type FactoryList,
  factoryKey,
  type RefreshAnswer,
  RefreshOutcome,
} from "./contract.ts";
import { createDiscovery, type FactoryDiscovery } from "./discovery.ts";
import { createFactoryWatch } from "./factory-details/factory-watch.ts";
import { createExecutables, type ExecutablesSettings } from "./factory-executable/executables.ts";
import { createPages, type Page, type PageListener } from "./open-pages/open-pages.ts";
import type { SearchPlacesSettings } from "./search-places/search-places.ts";

export type { PageListener };

export type ObservationSettings = SearchPlacesSettings & ExecutablesSettings;

export type OpenPage = {
  /** Называет фабрику, которая сейчас открыта на странице. */
  showFactory: (factory: Factory | undefined) => void;
  close: () => void;
};

export type Observation = Omit<FactoryDiscovery, "subscribe"> & {
  openPage: (listener: PageListener) => OpenPage;
  chooseClone: (factory: Factory, clone: string) => Promise<ExecutableChange>;
  choosePath: (factory: Factory, typed: string) => Promise<ExecutableChange>;
  refreshAwaiting: (factory: Factory) => Promise<RefreshAnswer>;
  /** Останавливает исполняемые файлы, которые ещё не ответили. */
  stopPrograms: () => Promise<void>;
};

const unknownFactory: ExecutableChange = {
  outcome: ExecutableOutcome.refused,
  reason: ExecutableRefusal.unknownFactory,
};

/** Ждёт список фабрик. Если страниц нет, ради него ищет фабрики один раз. */
function readList(discovery: FactoryDiscovery): Promise<FactoryList> {
  const { promise, resolve } = Promise.withResolvers<FactoryList>();
  const stop = discovery.subscribe((list) => {
    resolve(list);
    queueMicrotask(() => stop());
  });
  return promise;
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
  const watch = createFactoryWatch({ pages, executables, startBoard, clock });
  let stopDiscovery: (() => void) | undefined;

  function openPage(listener: PageListener): OpenPage {
    const page: Page = { listener, openFactory: undefined };
    const stopList = discovery.subscribe(listener.acceptList);
    pages.add(page);
    stopDiscovery ??= discovery.subscribe(watch.follow);
    return {
      showFactory(factory) {
        page.openFactory = factory;
        watch.followAwaiting();
      },
      close() {
        stopList();
        pages.remove(page);
        if (pages.hasNone()) stopWatching();
        else watch.followAwaiting();
      },
    };
  }

  function stopWatching() {
    stopDiscovery?.();
    stopDiscovery = undefined;
    watch.stop();
  }

  const isFound = async (factory: Factory) =>
    (await readList(discovery)).factories.some(
      (found) => factoryKey(found) === factoryKey(factory),
    );

  async function changeExecutable(factory: Factory, change: () => Promise<ExecutableChange>) {
    if (!(await isFound(factory))) return unknownFactory;
    const result = await change();
    if (result.outcome === ExecutableOutcome.changed) await watch.refresh();
    return result;
  }

  return {
    openPage,
    addPlace: discovery.addPlace,
    removePlace: discovery.removePlace,
    openFolder: discovery.openFolder,
    chooseClone: (factory, clone) =>
      changeExecutable(factory, () => executables.chooseClone(factory, clone)),
    choosePath: (factory, typed) =>
      changeExecutable(factory, () => executables.choosePath(factory, typed)),
    async refreshAwaiting(factory) {
      if (!(await isFound(factory))) return { outcome: RefreshOutcome.refused };
      watch.awaiting.askNow(factory);
      return { outcome: RefreshOutcome.asked };
    },
    stopPrograms: watch.awaiting.stopPrograms,
  };
}
