import type { FactoryList } from "../contract.ts";
import { allHomes } from "../search-places/known-places.ts";
import type { PlacesReading } from "../search-places/search-places.ts";
import type { FactoryHomeContents } from "./factory-home.ts";

/** Что может случиться при поиске фабрик. */
export const DiscoveryEvent = { placesRead: "placesRead", homeRead: "homeRead" } as const;
export type DiscoveryEvent =
  | { type: typeof DiscoveryEvent.placesRead; reading: PlacesReading }
  | { type: typeof DiscoveryEvent.homeRead; home: string; contents: FactoryHomeContents };

/** Всё, что прочитано к этому моменту. */
export type FoundFactories = {
  reading: PlacesReading | undefined;
  contents: ReadonlyMap<string, FactoryHomeContents>;
};

export const nothingFound: FoundFactories = { reading: undefined, contents: new Map() };

/** Папки, которые нужно читать. */
export const homesOf = ({ reading }: FoundFactories): string[] =>
  reading ? allHomes(reading.places).map(({ path }) => path) : [];

/** Что известно после события. О папках, которых нет среди мест поиска, ничего не помнит. */
export function afterEvent(found: FoundFactories, event: DiscoveryEvent): FoundFactories {
  const known =
    event.type === DiscoveryEvent.placesRead
      ? { ...found, reading: event.reading }
      : { ...found, contents: new Map(found.contents).set(event.home, event.contents) };
  const homes = homesOf(known);
  return {
    ...known,
    contents: new Map([...known.contents].filter(([home]) => homes.includes(home))),
  };
}

/** Список фабрик для страницы. Пока какое-нибудь место не прочитано ни разу, он был бы неполным. */
export function listOf(found: FoundFactories): FactoryList | undefined {
  const { reading, contents } = found;
  const homes = homesOf(found);
  const places = homes.flatMap((home) => {
    const read = contents.get(home);
    return read ? [{ home, ...read }] : [];
  });
  const isEveryHomeRead = places.length === homes.length;
  if (!reading || !isEveryHomeRead) return undefined;
  return {
    factories: places.flatMap(({ factories }) => factories),
    neverStartedProjects: places.flatMap(({ neverStartedProjects }) => neverStartedProjects),
    searchPlaces: places.map(({ home, availability, unreadableFolders }) => ({
      home,
      isDefault: home === reading.places.defaultHome.path,
      availability,
      unreadableFolders,
    })),
    brokenPlacesFile: reading.brokenFile,
  };
}
