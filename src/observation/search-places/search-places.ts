import { realpath } from "node:fs/promises";
import { createChangeQueue } from "../application-file/change-queue.ts";
import { type PlaceChange, PlaceOutcome, PlaceRefusal } from "../contract.ts";
import { late, silenceLimitMs, within } from "../folder-reading/deadline.ts";
import { expandTypedPath } from "../folder-reading/full-path.ts";
import { limitReading } from "../folder-reading/limited-reading.ts";
import {
  addPlace,
  createKnownPlaces,
  type FactoryHome,
  type KnownPlaces,
  removePlace,
} from "./known-places.ts";
import { createPlacesFile } from "./places-file.ts";
import { findPlaceRefusal } from "./typed-path.ts";

export type SearchPlacesSettings = { homeFolder: string; defaultHome: string; placesFile: string };

/** Места поиска и путь к файлу с ними, если этот файл испорчен. */
export type PlacesReading = { places: KnownPlaces; brokenFile: string | null };

/** Решает, какими станут места, или называет причину отказа. */
type Decide = (places: KnownPlaces) => Promise<KnownPlaces | PlaceRefusal>;

const changed: PlaceChange = { outcome: PlaceOutcome.changed };
const refuse = (reason: PlaceRefusal): PlaceChange => ({ outcome: PlaceOutcome.refused, reason });
const isRefusal = (result: KnownPlaces | PlaceRefusal) => typeof result === "string";

/** Раскрывает ссылки. Если диск недоступен, путь остаётся прежним. */
async function followLinks(path: string): Promise<FactoryHome> {
  const real = await within(
    silenceLimitMs,
    realpath(path).catch(() => path),
  );
  return { path, realPath: real === late ? path : real };
}

/** Читает и меняет места поиска. Единственный источник правды о них это файл приложения. */
export function createSearchPlaces({ homeFolder, defaultHome, placesFile }: SearchPlacesSettings) {
  const checkFolder = limitReading(findPlaceRefusal);
  const file = createPlacesFile(placesFile);
  const inTurn = createChangeQueue();
  let lastRead: { pathsKey: string; places: KnownPlaces } | undefined;

  async function resolvePlaces(paths: readonly string[]): Promise<KnownPlaces> {
    return createKnownPlaces(
      await followLinks(defaultHome),
      await Promise.all(paths.map(followLinks)),
    );
  }

  async function read(): Promise<PlacesReading> {
    const saved = await file.read();
    const paths = saved ?? [];
    // Файл читают раз в секунду, а ссылки раскрываем заново, только когда он изменился.
    const pathsKey = JSON.stringify(paths);
    if (lastRead?.pathsKey !== pathsKey) {
      lastRead = { pathsKey, places: await resolvePlaces(paths) };
    }
    return { places: lastRead.places, brokenFile: saved ? null : placesFile };
  }

  // Requirement: observation/search-places / Места сохраняются
  async function save({ added }: KnownPlaces): Promise<PlaceChange> {
    try {
      await file.write(added.map(({ path }) => path));
      return changed;
    } catch {
      // Причин много: нет прав, кончилось место, диск отключён. Человеку важно, какой файл не записан.
      return { outcome: PlaceOutcome.notSaved, file: placesFile };
    }
  }

  /** Меняет места по правилам агрегата и сохраняет итог. Испорченный файл не затирает. */
  async function change(decide: Decide): Promise<PlaceChange> {
    const { places, brokenFile } = await read();
    if (brokenFile) return { outcome: PlaceOutcome.fileBroken, file: brokenFile };
    const result = await decide(places);
    return isRefusal(result) ? refuse(result) : save(result);
  }

  // Requirement: observation/search-places / Добавление места по пути
  /** Какими станут места, если добавить к ним введённый путь, или почему его добавить нельзя. */
  async function addTypedPath(
    places: KnownPlaces,
    typed: string,
  ): Promise<KnownPlaces | PlaceRefusal> {
    const path = expandTypedPath(typed, homeFolder);
    if (!path) return PlaceRefusal.incompletePath;
    const refusal = await checkFolder(path);
    if (refusal === late) return PlaceRefusal.notResponding;
    return refusal ?? addPlace(places, await followLinks(path));
  }

  return {
    read,
    add: (typed: string) => inTurn(() => change((places) => addTypedPath(places, typed))),
    remove: (path: string) => inTurn(() => change(async (places) => removePlace(places, path))),
  };
}
