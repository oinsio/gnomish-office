import { expect, test } from "vitest";
import { completeSet } from "../../tests/fixtures/set-folders.ts";
import { buildModelSet } from "./catalog/model-set.ts";
import { orderSets } from "./model-sets.ts";

function named(code: string, name: string) {
  const { description, texts, ...folder } = completeSet();
  const en = { ...texts.en, name };
  return buildModelSet({
    ...folder,
    name: code,
    description: { ...description, code },
    texts: { en },
  });
}

test("Обычный набор первый, остальные по английскому названию", () => {
  const sets = [named("a", "Zebras"), named("gnomes", "Gnomes"), named("z", "Ants")];
  expect(orderSets(sets).map(({ code }) => code)).toEqual(["gnomes", "z", "a"]);
});
