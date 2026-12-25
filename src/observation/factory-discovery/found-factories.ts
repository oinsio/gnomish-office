import type { FactoryList } from "../contract.ts";
import { withoutHidden } from "../hidden-factories/hidden-list.ts";
import type { HiddenReading } from "../hidden-factories/hidden-store.ts";
import { allHomes } from "../search-places/known-places.ts";
import type { PlacesReading } from "../search-places/search-places.ts";
import type { FactoryHomeContents } from "./factory-home.ts";

/** Что может случиться при поиске фабрик. */
export const DiscoveryEvent = {
  placesRead: "placesRead",
  homeRead: "homeRead",
  hiddenRead: "hiddenRead",
} as const;
export type DiscoveryEvent =
  | { type: typeof DiscoveryEvent.placesRead; reading: PlacesReading }
  | { type: typeof DiscoveryEvent.homeRead; home: string; contents: FactoryHomeContents }
  | { type: typeof DiscoveryEvent.hiddenRead; reading: HiddenReading };

/** Всё, что прочитано к этому моменту. */
export type FoundFactories = {
  reading: PlacesReading | undefined;
  contents: ReadonlyMap<string, FactoryHomeContents>;
  hidden: HiddenReading | undefined;
};

export const nothingFound: FoundFactories = {
  reading: undefined,
  contents: new Map(),
  hidden: undefined,
};

/** Папки, которые нужно читать. */
export const homesOf = ({ reading }: FoundFactories): string[] =>
  reading ? allHomes(reading.places).map(({ path }) => path) : [];

function addEvent(found: FoundFactories, event: DiscoveryEvent): FoundFactories {
  switch (event.type) {
    case DiscoveryEvent.placesRead:
      return { ...found, reading: event.reading };
    case DiscoveryEvent.homeRead:
      return { ...found, contents: new Map(found.contents).set(event.home, event.contents) };
    case DiscoveryEvent.hiddenRead:
      return { ...found, hidden: event.reading };
  }
}

/** Что известно после события. О папках, которых нет среди мест поиска, ничего не помнит. */
export function afterEvent(found: FoundFactories, event: DiscoveryEvent): FoundFactories {
  const known = addEvent(found, event);
  const homes = homesOf(known);
  return {
    ...known,
    contents: new Map([...known.contents].filter(([home]) => homes.includes(home))),
  };
}

// Requirement: observation/factory-discovery / Что считается фабрикой
/**
 * Список фабрик для страницы, без скрытого. Пока какое-нибудь место или само скрытое не прочитано
 * ни разу, он был бы неверным.
 */
export function listOf(found: FoundFactories): FactoryList | undefined {
  const { reading, contents, hidden } = found;
  const homes = homesOf(found);
  const places = homes.flatMap((home) => {
    const read = contents.get(home);
    return read ? [{ home, ...read }] : [];
  });
  const isEveryHomeRead = places.length === homes.length;
  if (!reading || !hidden || !isEveryHomeRead) return undefined;
  return {
    ...withoutHidden(
      {
        factories: places.flatMap(({ factories }) => factories),
        neverStartedProjects: places.flatMap(({ neverStartedProjects }) => neverStartedProjects),
      },
      hidden.hidden,
    ),
    searchPlaces: places.map(({ home, availability, unreadableFolders }) => ({
      home,
      isDefault: home === reading.places.defaultHome.path,
      availability,
      unreadableFolders,
    })),
    brokenPlacesFile: reading.brokenFile,
    hidden: [...hidden.hidden],
    brokenHiddenFile: hidden.brokenFile,
  };
}
