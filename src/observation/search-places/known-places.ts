import { PlaceRefusal } from "../contract.ts";

/** Папка фабрик. К ней могут вести разные пути, поэтому рядом лежит путь без ссылок. */
export type FactoryHome = { path: string; realPath: string };

/** Места поиска. Папка по умолчанию входит в них всегда, остальные добавил человек. */
export type KnownPlaces = { defaultHome: FactoryHome; added: readonly FactoryHome[] };

export const allHomes = ({ defaultHome, added }: KnownPlaces) => [defaultHome, ...added];

const isKnown = (places: KnownPlaces, home: FactoryHome) =>
  allHomes(places).some(({ realPath }) => realPath === home.realPath);

/** Собирает места. Папка, которая встретилась второй раз, пропускается. */
export function createKnownPlaces(
  defaultHome: FactoryHome,
  added: readonly FactoryHome[],
): KnownPlaces {
  const isRepeated = (home: FactoryHome, index: number) =>
    isKnown({ defaultHome, added: added.slice(0, index) }, home);
  return { defaultHome, added: added.filter((home, index) => !isRepeated(home, index)) };
}

// Requirement: observation/search-places / Одно место один раз
export function addPlace(
  places: KnownPlaces,
  home: FactoryHome,
): KnownPlaces | typeof PlaceRefusal.alreadyAdded {
  if (isKnown(places, home)) return PlaceRefusal.alreadyAdded;
  return { ...places, added: [...places.added, home] };
}

// Requirement: observation/search-places / Удаление места
export function removePlace(
  places: KnownPlaces,
  path: string,
): KnownPlaces | typeof PlaceRefusal.defaultPlace {
  if (path === places.defaultHome.path) return PlaceRefusal.defaultPlace;
  return { ...places, added: places.added.filter((home) => home.path !== path) };
}
