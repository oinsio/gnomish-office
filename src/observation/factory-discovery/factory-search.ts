import { Availability, type FactoryList } from "../contract.ts";
import { late, silenceLimitMs, within } from "../folder-reading/deadline.ts";
import { readRepeatedly } from "../folder-reading/repeated-reading.ts";
import type { HiddenReading } from "../hidden-factories/hidden-store.ts";
import type { PlacesReading } from "../search-places/search-places.ts";
import { emptyFactoryHome, type FactoryHomeContents } from "./factory-home.ts";
import { afterEvent, DiscoveryEvent, homesOf, listOf, nothingFound } from "./found-factories.ts";

type ReadHome = (home: string) => Promise<FactoryHomeContents>;

/** Откуда поиск узнаёт места, скрытое и содержимое папок фабрик. */
export type SearchSources = {
  readPlaces: () => Promise<PlacesReading>;
  readHidden: () => Promise<HiddenReading>;
  readHome: ReadHome;
};
type Tell = (event: DiscoveryEvent) => void;

// Requirement: observation/factory-discovery / Недоступное место
/** Раз в секунду сообщает, что лежит в папке. О папке, которая молчит, говорит, не дожидаясь ответа. */
const watchHome = (home: string, readHome: ReadHome, tell: Tell) =>
  readRepeatedly(async (isStopped) => {
    const reading = readHome(home);
    const answer = await within(silenceLimitMs, reading);
    const contents = answer === late ? emptyFactoryHome(Availability.notResponding) : answer;
    if (!isStopped()) tell({ type: DiscoveryEvent.homeRead, home, contents });
    // Молчащую папку не читаем второй раз, пока не кончилось это чтение.
    await reading;
  });

/** Следит ровно за теми папками, которые названы в последнем вызове. */
function createHomeWatches(readHome: ReadHome, tell: Tell) {
  const stops = new Map<string, () => void>();
  return (homes: readonly string[]) => {
    for (const [home, stop] of stops) {
      if (homes.includes(home)) continue;
      stop();
      stops.delete(home);
    }
    for (const home of homes) {
      if (!stops.has(home)) stops.set(home, watchHome(home, readHome, tell));
    }
  };
}

export type FactorySearch = {
  /** Последний полный список. Его нет, пока не прочитаны все места. */
  list: () => FactoryList | undefined;
  /** Перечитывает список мест, не дожидаясь очередной секунды. */
  refreshPlaces: () => Promise<void>;
  /** Перечитывает скрытое, не дожидаясь очередной секунды. */
  refreshHidden: () => Promise<void>;
  stop: () => void;
};

// Requirement: observation/factory-discovery / Свежесть списка
/** Ищет фабрики во всех местах и сообщает о списке, только когда он изменился. */
export function startFactorySearch(
  { readPlaces, readHidden, readHome }: SearchSources,
  onChange: (list: FactoryList) => void,
): FactorySearch {
  let found = nothingFound;
  let list: FactoryList | undefined;
  let isStopped = false;
  const watchHomes = createHomeWatches(readHome, happen);

  /** Весь путь от прочитанной папки до страницы: событие меняет найденное, а новый список уходит. */
  function happen(event: DiscoveryEvent) {
    found = afterEvent(found, event);
    watchHomes(homesOf(found));
    const next = listOf(found);
    if (!next || JSON.stringify(next) === JSON.stringify(list)) return;
    list = next;
    onChange(next);
  }

  async function refreshPlaces() {
    const reading = await readPlaces();
    if (!isStopped) happen({ type: DiscoveryEvent.placesRead, reading });
  }

  async function refreshHidden() {
    const reading = await readHidden();
    if (!isStopped) happen({ type: DiscoveryEvent.hiddenRead, reading });
  }

  const stopRefreshing = [refreshPlaces, refreshHidden].map((refresh) => readRepeatedly(refresh));
  return {
    list: () => list,
    refreshPlaces,
    refreshHidden,
    stop: () => {
      isStopped = true;
      for (const stop of stopRefreshing) stop();
      watchHomes([]);
    },
  };
}
