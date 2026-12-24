import { PlaceRefusal } from "../contract.ts";

/** Папка фабрик. К ней могут вести разные пути, поэтому рядом лежит путь без ссылок. */
export type FactoryHome = { path: string; realPath: string };

/** Места поиска. Папка по умолчанию входит в них всегда, остальные добавил человек. */
export type KnownPlaces = { defaultHome: FactoryHome; added: readonly FactoryHome[] };

export const allHomes = ({ defaultHome, added }: KnownPlaces) => [defaultHome, ...added];

const isKnown = (places: KnownPlaces, home: FactoryHome) =>
  allHomes(places).some(({ realPath }) => realPath === home.realPath);

const withPlace = (places: KnownPlaces, home: FactoryHome): KnownPlaces => ({
  ...places,
  added: [...places.added, home],
});

/** Собирает места. Папка, которая встретилась второй раз, пропускается. */
export function createKnownPlaces(
  defaultHome: FactoryHome,
  added: readonly FactoryHome[],
): KnownPlaces {
  let places: KnownPlaces = { defaultHome, added: [] };
  for (const home of added) {
    if (!isKnown(places, home)) places = withPlace(places, home);
  }
  return places;
}

// Requirement: observation/search-places / Одно место один раз
export function addPlace(
  places: KnownPlaces,
  home: FactoryHome,
): KnownPlaces | typeof PlaceRefusal.alreadyAdded {
  if (isKnown(places, home)) return PlaceRefusal.alreadyAdded;
  return withPlace(places, home);
}

// Requirement: observation/search-places / Удаление места
export function removePlace(
  places: KnownPlaces,
  path: string,
): KnownPlaces | typeof PlaceRefusal.defaultPlace {
  if (path === places.defaultHome.path) return PlaceRefusal.defaultPlace;
  return { ...places, added: places.added.filter((home) => home.path !== path) };
}
