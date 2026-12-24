import { type FactoryList, type FolderView, type PlaceChange, PlaceOutcome } from "./contract.ts";
import { type FactoryHomeContents, readFactoryHome } from "./factory-discovery/factory-home.ts";
import { type FactorySearch, startFactorySearch } from "./factory-discovery/factory-search.ts";
import { createFolderOpening } from "./search-places/folder-view.ts";
import { createSearchPlaces, type SearchPlacesSettings } from "./search-places/search-places.ts";

export { defaultFactoryHome } from "./search-places/default-home.ts";

type Listener = (list: FactoryList) => void;

export type FactoryDiscovery = {
  /** Присылает список сразу и при каждом изменении, пока подписку не отменят. */
  subscribe: (listener: Listener) => () => void;
  addPlace: (typedPath: string) => Promise<PlaceChange>;
  removePlace: (home: string) => Promise<PlaceChange>;
  /** Без пути открывает домашнюю папку. */
  openFolder: (path?: string) => Promise<FolderView>;
};

/** Следит за фабриками компьютера, пока на список кто-то подписан. */
export function createDiscovery(
  settings: SearchPlacesSettings,
  readHome: (home: string) => Promise<FactoryHomeContents> = readFactoryHome,
): FactoryDiscovery {
  const places = createSearchPlaces(settings);
  const openFolder = createFolderOpening();
  const listeners = new Set<Listener>();
  let search: FactorySearch | undefined;

  function subscribe(listener: Listener) {
    listeners.add(listener);
    const list = search?.list();
    if (list) listener(list);
    search ??= startFactorySearch(places.read, readHome, (next) => {
      for (const notify of listeners) notify(next);
    });
    return () => {
      listeners.delete(listener);
      if (listeners.size > 0) return;
      search?.stop();
      search = undefined;
    };
  }

  /** Ждёт, чем кончится просьба. Если места изменились, сразу перечитывает их. */
  async function refreshAfter(change: Promise<PlaceChange>): Promise<PlaceChange> {
    const result = await change;
    if (result.outcome === PlaceOutcome.changed) await search?.refreshPlaces();
    return result;
  }

  return {
    subscribe,
    addPlace: (typedPath) => refreshAfter(places.add(typedPath)),
    removePlace: (home) => refreshAfter(places.remove(home)),
    openFolder: (path = settings.homeFolder) => openFolder(path),
  };
}
