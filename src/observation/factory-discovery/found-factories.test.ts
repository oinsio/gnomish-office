import { expect, test } from "vitest";
import type { PlacesReading } from "../search-places/search-places.ts";
import { emptyFactoryHome, type FactoryHomeContents } from "./factory-home.ts";
import {
  afterEvent,
  DiscoveryEvent,
  type FoundFactories,
  listOf,
  nothingFound,
} from "./found-factories.ts";

const anna = "/Users/anna/.gnomish";
const work = "/Volumes/work";

const places = (...added: string[]): PlacesReading => ({
  places: {
    defaultHome: { path: anna, realPath: anna },
    added: added.map((path) => ({ path, realPath: path })),
  },
  brokenFile: null,
});
const homeWith = (home: string, project: string): FactoryHomeContents => ({
  ...emptyFactoryHome("available"),
  factories: [{ home, project, instanceName: "default" }],
});

const placesRead = (reading: PlacesReading) => ({ type: DiscoveryEvent.placesRead, reading });
const homeRead = (home: string, project: string) => ({
  type: DiscoveryEvent.homeRead,
  home,
  contents: homeWith(home, project),
});

const after = (...events: Parameters<typeof afterEvent>[1][]) =>
  events.reduce(afterEvent, nothingFound);
const projects = (found: FoundFactories) => listOf(found)?.factories.map(({ project }) => project);

test("Пока прочитаны не все места, списка нет", () => {
  expect(listOf(nothingFound)).toBeUndefined();
  expect(projects(after(placesRead(places(work)), homeRead(anna, "bakery")))).toBeUndefined();
});

test("Фабрики стоят в порядке мест, а не в порядке чтения", () => {
  const found = after(
    placesRead(places(work)),
    homeRead(work, "weather"),
    homeRead(anna, "bakery"),
  );
  expect(projects(found)).toEqual(["bakery", "weather"]);
});

test("Новое чтение папки заменяет прежнее", () => {
  const found = after(placesRead(places()), homeRead(anna, "bakery"), homeRead(anna, "weather"));
  expect(projects(found)).toEqual(["weather"]);
});

test("Место убрали и добавили снова: старое содержимое забыто", () => {
  const removed = after(
    placesRead(places(work)),
    homeRead(anna, "bakery"),
    homeRead(work, "weather"),
    placesRead(places()),
  );
  expect(projects(removed)).toEqual(["bakery"]);
  expect(projects(afterEvent(removed, placesRead(places(work))))).toBeUndefined();
});

test("Папка, которой уже нет среди мест, пропускается", () => {
  const found = after(placesRead(places()), homeRead(anna, "bakery"), homeRead(work, "weather"));
  expect(projects(found)).toEqual(["bakery"]);
});
