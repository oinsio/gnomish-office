import { expect, test } from "vitest";
import { addPlace, createKnownPlaces, removePlace } from "./known-places.ts";

const anna = { path: "/Users/anna/.gnomish", realPath: "/Users/anna/.gnomish" };
const work = { path: "/Volumes/work", realPath: "/Volumes/work" };
const linkToWork = { path: "/Users/anna/link", realPath: "/Volumes/work" };
const linkToAnna = { path: "/tmp/gnomish", realPath: "/Users/anna/.gnomish" };

test("Папка по умолчанию входит в места всегда", () => {
  expect(createKnownPlaces(anna, [])).toEqual({ defaultHome: anna, added: [] });
});

test("Одна и та же папка входит в места один раз", () => {
  expect(createKnownPlaces(anna, [work, linkToWork, linkToAnna])).toEqual({
    defaultHome: anna,
    added: [work],
  });
});

test("Новое место добавляется в конец", () => {
  expect(addPlace(createKnownPlaces(anna, []), work)).toEqual({ defaultHome: anna, added: [work] });
});

test.each([
  ["та же папка", work],
  ["ссылка на неё", linkToWork],
  ["ссылка на папку по умолчанию", linkToAnna],
])("Знакомое место второй раз не добавляется: %s", (_case, place) => {
  expect(addPlace(createKnownPlaces(anna, [work]), place)).toBe("alreadyAdded");
});

test("Добавленное место можно убрать, и второй раз это ничего не меняет", () => {
  const places = createKnownPlaces(anna, [work]);
  const without = { defaultHome: anna, added: [] };
  expect(removePlace(places, work.path)).toEqual(without);
  expect(removePlace(createKnownPlaces(anna, []), work.path)).toEqual(without);
});

test("Папку по умолчанию убрать нельзя", () => {
  expect(removePlace(createKnownPlaces(anna, [work]), anna.path)).toBe("defaultPlace");
});
