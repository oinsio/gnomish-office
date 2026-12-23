import type { FactoryList } from "../contract.ts";
import type { KnownPlaces } from "../search-places/search-places.ts";
import type { FactoryHomeContents } from "./factory-home.ts";
import { type PlaceWatch, pauseBetweenReadings, watchPlace } from "./place-watch.ts";

type ReadHome = (home: string) => Promise<FactoryHomeContents>;
type PlaceContents = FactoryHomeContents & { home: string };

function buildList(places: readonly PlaceContents[], brokenPlacesFile: string | null): FactoryList {
  return {
    factories: places.flatMap(({ factories }) => factories),
    neverStartedProjects: places.flatMap(({ neverStartedProjects }) => neverStartedProjects),
    searchPlaces: places.map(({ home, availability, unreadableFolders }, index) => ({
      home,
      isDefault: index === 0,
      availability,
      unreadableFolders,
    })),
    brokenPlacesFile,
  };
}

/** Следит ровно за теми папками, которые названы в последнем вызове `follow`. */
function createPlaceWatches(readHome: ReadHome, onRead: () => void) {
  const watches = new Map<string, PlaceWatch>();

  function follow(homes: readonly string[]) {
    for (const [home, watch] of watches) {
      if (homes.includes(home)) continue;
      watch.stop();
      watches.delete(home);
    }
    for (const home of homes) {
      if (!watches.has(home))
        watches.set(
          home,
          watchPlace(() => readHome(home), onRead),
        );
    }
  }

  /** Содержимое мест в порядке `homes` без тех, которые ещё ни разу не прочитаны. */
  function contentsOf(homes: readonly string[]): PlaceContents[] {
    return homes.flatMap((home) => {
      const contents = watches.get(home)?.contents;
      return contents ? [{ home, ...contents }] : [];
    });
  }

  return { follow, contentsOf };
}

export type FactorySearch = {
  /** Последний полный список. Его нет, пока не прочитаны все места. */
  list: () => FactoryList | undefined;
  /** Перечитывает список мест, не дожидаясь очередной секунды. */
  refreshPlaces: () => Promise<void>;
  stop: () => void;
};

// Requirement: observation/factory-discovery / Свежесть списка
/** Ищет фабрики во всех местах и сообщает о списке, только когда он изменился. */
export function startFactorySearch(
  readPlaces: () => Promise<KnownPlaces>,
  readHome: ReadHome,
  onChange: (list: FactoryList) => void,
): FactorySearch {
  let places: KnownPlaces = { homes: [], brokenFile: null };
  let list: FactoryList | undefined;
  let timer: NodeJS.Timeout | undefined;
  let isStopped = false;
  const watches = createPlaceWatches(readHome, publish);

  function publish() {
    const contents = watches.contentsOf(places.homes);
    // Пока хотя бы одно место ещё не прочитано ни разу, список был бы неполным.
    if (contents.length < places.homes.length) return;
    const next = buildList(contents, places.brokenFile);
    if (JSON.stringify(next) === JSON.stringify(list)) return;
    list = next;
    onChange(next);
  }

  async function refreshPlaces() {
    const next = await readPlaces();
    if (isStopped) return;
    places = next;
    watches.follow(places.homes);
    publish();
  }

  async function keepRefreshing() {
    await refreshPlaces();
    if (!isStopped) timer = setTimeout(keepRefreshing, pauseBetweenReadings);
  }

  void keepRefreshing();
  return {
    list: () => list,
    refreshPlaces,
    stop: () => {
      isStopped = true;
      clearTimeout(timer);
      watches.follow([]);
    },
  };
}
