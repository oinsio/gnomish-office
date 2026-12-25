import {
  type FactoryList,
  type FolderView,
  type HiddenRecord,
  type PlaceChange,
  PlaceOutcome,
} from "./contract.ts";
import { type FactoryHomeContents, readFactoryHome } from "./factory-discovery/factory-home.ts";
import { type FactorySearch, startFactorySearch } from "./factory-discovery/factory-search.ts";
import type { Found } from "./hidden-factories/hidden-list.ts";
import { createHiddenStore } from "./hidden-factories/hidden-store.ts";
import type { HidingAnswer } from "./hiding-contract.ts";
import { createFolderOpening } from "./search-places/folder-view.ts";
import { createSearchPlaces, type SearchPlacesSettings } from "./search-places/search-places.ts";

export { defaultFactoryHome } from "./search-places/default-home.ts";

export type DiscoverySettings = SearchPlacesSettings & { hiddenFile: string };

type Listener = (list: FactoryList) => void;

export type FactoryDiscovery = {
  /** Присылает список сразу и при каждом изменении, пока подписку не отменят. */
  subscribe: (listener: Listener) => () => void;
  addPlace: (typedPath: string) => Promise<PlaceChange>;
  removePlace: (home: string) => Promise<PlaceChange>;
  /** Скрывает то, что сейчас найдено. */
  hide: (record: HiddenRecord, found: Found) => Promise<HidingAnswer>;
  reveal: (record: HiddenRecord) => Promise<HidingAnswer>;
  /** Без пути открывает домашнюю папку. */
  openFolder: (path?: string) => Promise<FolderView>;
};

/** Следит за фабриками компьютера, пока на список кто-то подписан. */
export function createDiscovery(
  settings: DiscoverySettings,
  readHome: (home: string) => Promise<FactoryHomeContents> = readFactoryHome,
): FactoryDiscovery {
  const places = createSearchPlaces(settings);
  const hidden = createHiddenStore(settings.hiddenFile);
  const openFolder = createFolderOpening();
  const listeners = new Set<Listener>();
  const sources = { readPlaces: places.read, readHidden: hidden.read, readHome };
  let search: FactorySearch | undefined;

  function subscribe(listener: Listener) {
    listeners.add(listener);
    const list = search?.list();
    if (list) listener(list);
    search ??= startFactorySearch(sources, (next) => {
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

  /** Ждёт, чем кончится просьба, и сразу перечитывает скрытое. */
  async function refreshHiddenAfter(change: Promise<HidingAnswer>): Promise<HidingAnswer> {
    const answer = await change;
    await search?.refreshHidden();
    return answer;
  }

  return {
    subscribe,
    addPlace: (typedPath) => refreshAfter(places.add(typedPath)),
    removePlace: (home) => refreshAfter(places.remove(home)),
    hide: (record, found) => refreshHiddenAfter(hidden.hide(record, found)),
    reveal: (record) => refreshHiddenAfter(hidden.reveal(record)),
    openFolder: (path = settings.homeFolder) => openFolder(path),
  };
}
