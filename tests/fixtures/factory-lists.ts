import type { Factory, FactoryList, SearchPlace } from "../../src/observation/contract.ts";

export const annaHome = "/Users/anna/.gnomish";
export const workHome = "/Volumes/work/gnomish";

export function factory(project: string, instanceName = "default", home = annaHome): Factory {
  return { home, project, instanceName };
}

export function searchPlace(home: string, changed: Partial<SearchPlace> = {}): SearchPlace {
  const isDefault = home === annaHome;
  return { home, isDefault, availability: "available", unreadableFolders: [], ...changed };
}

export function factoryList(factories: Factory[], changed: Partial<FactoryList> = {}): FactoryList {
  return {
    factories,
    neverStartedProjects: [],
    searchPlaces: [searchPlace(annaHome)],
    brokenPlacesFile: null,
    hidden: [],
    brokenHiddenFile: null,
    ...changed,
  };
}
