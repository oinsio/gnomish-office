import { realpath } from "node:fs/promises";
import type { PlaceChange, PlaceRefusal } from "../contract.ts";
import { late, within } from "../folder-reading/deadline.ts";
import { readPlacesFile, writePlacesFile } from "./places-file.ts";
import { expandTypedPath, findPlaceRefusal } from "./typed-path.ts";

export type SearchPlacesSettings = { homeFolder: string; defaultHome: string; placesFile: string };

/** Папка по умолчанию стоит первой. */
export type KnownPlaces = { homes: string[]; brokenFile: string | null };

const changed: PlaceChange = { outcome: "changed" };
const refuse = (reason: PlaceRefusal): PlaceChange => ({ outcome: "refused", reason });

const linkReadingLimit = 1000;

/** Путь, в котором система раскрыла ссылки. Если диск недоступен, прежний путь. */
async function followLinks(path: string): Promise<string> {
  const real = await within(
    linkReadingLimit,
    realpath(path).catch(() => path),
  );
  return real === late ? path : real;
}

/** Места поиска. Единственный источник правды о добавленных местах это файл приложения. */
export function createSearchPlaces({ homeFolder, defaultHome, placesFile }: SearchPlacesSettings) {
  let lastChange: Promise<unknown> = Promise.resolve();
  let known: { added: string; homes: string[] } | undefined;

  // Requirement: observation/search-places / Одно место один раз
  /** Одна и та же папка входит в места один раз, даже если к ней ведут разные пути. */
  async function withoutRepeats(homes: readonly string[]): Promise<string[]> {
    const realPaths = await Promise.all(homes.map(followLinks));
    return homes.filter((_home, index) => realPaths.indexOf(realPaths[index] ?? "") === index);
  }

  async function read(): Promise<KnownPlaces> {
    const added = await readPlacesFile(placesFile);
    if (!added) return { homes: [defaultHome], brokenFile: placesFile };
    // Список читают раз в секунду, а ссылки раскрываем заново, только когда он изменился.
    const key = JSON.stringify(added);
    if (known?.added !== key) {
      known = { added: key, homes: await withoutRepeats([defaultHome, ...added]) };
    }
    return { homes: known.homes, brokenFile: null };
  }

  async function save(places: readonly string[]): Promise<PlaceChange> {
    try {
      await writePlacesFile(placesFile, places);
      return changed;
    } catch {
      // Причин много: нет прав, кончилось место, диск отключён. Человеку важно, какой файл не записан.
      return { outcome: "notSaved", file: placesFile };
    }
  }

  // Requirement: observation/search-places / Добавление места по пути
  async function addNow(typed: string): Promise<PlaceChange> {
    const { homes, brokenFile } = await read();
    if (brokenFile) return { outcome: "fileBroken", file: brokenFile };
    const path = expandTypedPath(typed, homeFolder);
    if (!path) return refuse("incompletePath");
    const reason = await findPlaceRefusal(path);
    if (reason) return refuse(reason);
    const isNew = (await withoutRepeats([...homes, path])).length > homes.length;
    return isNew ? save([...homes.slice(1), path]) : refuse("alreadyAdded");
  }

  // Requirement: observation/search-places / Удаление места
  async function removeNow(home: string): Promise<PlaceChange> {
    const { homes, brokenFile } = await read();
    if (home === defaultHome) return refuse("defaultPlace");
    if (brokenFile) return { outcome: "fileBroken", file: brokenFile };
    return homes.includes(home) ? save(homes.slice(1).filter((other) => other !== home)) : changed;
  }

  /** Изменения идут по очереди, иначе второе затёрло бы первое. */
  function afterLastChange(change: () => Promise<PlaceChange>): Promise<PlaceChange> {
    const next = lastChange.then(change);
    lastChange = next.catch(() => undefined);
    return next;
  }

  return {
    read,
    add: (typed: string) => afterLastChange(() => addNow(typed)),
    remove: (home: string) => afterLastChange(() => removeNow(home)),
  };
}
