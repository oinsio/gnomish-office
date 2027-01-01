import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { openCrew } from "../../tests/fixtures/crew-in-hall.ts";
import { setNamed } from "../../tests/fixtures/hall-gnome.ts";
import { atStation, restingOnly } from "../../tests/fixtures/situations.ts";
import { listChoices } from "./catalog/gnome-costume.ts";
import { haveSameLook } from "./movement/gnome-appearances.ts";
import type { Appearance, AppearanceChoices } from "./roles.ts";

/** Черты и вещи ролей набора. У набора без моделей гномов их нет. */
function choicesIn(code: string): AppearanceChoices | undefined {
  const { gnomes, passports } = setNamed(code);
  return gnomes && listChoices(gnomes, passports);
}

/** Случай от нуля до единицы, который зависит только от начального числа. */
function chanceFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

const stages = 4;
/** При таком пределе положено пять судей и три арбитра. */
const wideLimit = 40;

/** Входит в цех, где работники заняты задачами, а пять судей и три арбитра отдыхают. */
function enterWith(code: string, workers: number, seed = 1) {
  const appearances = choicesIn(code);
  const tasksAtStations = Array.from({ length: workers }, (_task, index) =>
    atStation(String(100 + index), index % stages),
  );
  const resting = restingOnly({ judge: 5, arbiter: 3 });
  const hall = openCrew(stages, { tasksAtStations, resting }, wideLimit, {
    coats: ["ginger"],
    coatOrder: [],
    chance: chanceFrom(seed),
    ...(appearances && { appearances }),
  });
  return hall.crew.characters();
}

const seeds = fc.integer({ min: 1, max: 2_147_483_646 });

/** Пары гномов, которых не отличить друг от друга. */
const findTwins = (appearances: Appearance[], choices: AppearanceChoices) =>
  appearances.flatMap((one, index) =>
    appearances.slice(index + 1).filter((other) => haveSameLook(choices, one, other)),
  );

describe("Гномы цеха с набором «Гномы и котята»", () => {
  // Scenario: scene/crew-variety / Каждый гном одет по своей роли
  test("Каждый гном одет по своей роли", () => {
    fc.assert(
      fc.property(seeds, (seed) => {
        const gnomes = enterWith("gnomes", 10, seed);
        const clothesOf = (wanted: string) =>
          gnomes
            .filter(({ role }) => role === wanted)
            .map(({ appearance }) => appearance?.values ?? {});
        const bibs = ["medal", "gear", "pocket", "denim", "valve", "trim"];
        const workers = clothesOf("worker");
        expect(workers).toHaveLength(10);
        expect(workers.filter(({ apron = "" }) => !bibs.includes(apron))).toEqual([]);
        expect(workers.filter(({ shirt = "" }) => ["vest", "navy"].includes(shirt))).toEqual([]);
        expect(clothesOf("judge").map(({ shirt, apron }) => [shirt, apron])).toEqual(
          Array(5).fill(["vest", "measure"]),
        );
        expect(clothesOf("arbiter").map(({ shirt, apron, back }) => [shirt, apron, back])).toEqual(
          Array(3).fill(["navy", "off", "tube"]),
        );
      }),
      { numRuns: 30 },
    );
  });

  // Scenario: scene/crew-variety / Восемнадцать гномов без одинаковых
  test.each([10, 32])("Без одинаковых: работников %d, судей 5, арбитров 3", (workers) => {
    const choices = choicesIn("gnomes") as AppearanceChoices;
    fc.assert(
      fc.property(seeds, (seed) => {
        const appearances = enterWith("gnomes", workers, seed).flatMap(
          ({ appearance }) => appearance ?? [],
        );
        expect(appearances).toHaveLength(workers + 8);
        expect(findTwins(appearances, choices)).toEqual([]);
      }),
      { numRuns: 30 },
    );
  });

  /** Сколько гномов носит самое частое из этих значений. */
  const mostCommon = (worn: readonly (string | undefined)[]) =>
    Math.max(...worn.map((value) => worn.filter((other) => other === value).length));

  /** Облики восемнадцати гномов: всех или только работников. */
  function appearancesOf(seed: number, wanted: "все" | "работники") {
    return enterWith("gnomes", 10, seed)
      .filter(({ role }) => wanted === "все" || role === "worker")
      .flatMap(({ appearance }) => appearance ?? []);
  }

  // Scenario: scene/crew-variety / Черты розданы поровну
  test("Черты розданы поровну: модель", () => {
    fc.assert(
      fc.property(seeds, (seed) => {
        const models = appearancesOf(seed, "все").map(({ model }) => model);
        expect(models).toHaveLength(18);
        expect(mostCommon(models)).toBe(3);
      }),
      { numRuns: 100 },
    );
  });

  // Scenario: scene/crew-variety / Черты розданы поровну
  test.each([
    { trait: "hairdo", whose: "все", most: 2 },
    { trait: "goggles", whose: "все", most: 6 },
    { trait: "glass", whose: "все", most: 3 },
    { trait: "iris", whose: "все", most: 2 },
    { trait: "gloves", whose: "все", most: 9 },
    { trait: "boots", whose: "все", most: 4 },
    { trait: "shirt", whose: "работники", most: 2 },
    { trait: "apron", whose: "работники", most: 2 },
  ] as const)("Черты розданы поровну: $trait, $whose", ({ trait, whose, most }) => {
    fc.assert(
      fc.property(seeds, (seed) => {
        const worn = appearancesOf(seed, whose).map(({ values }) => values[trait]);
        expect(worn).not.toContain(undefined);
        expect(mostCommon(worn)).toBeLessThanOrEqual(most);
      }),
      { numRuns: 100 },
    );
  });

  // Scenario: scene/crew-variety / У гномов с одним лицом разный цвет волос
  test("У гномов с одним лицом разный цвет волос", () => {
    fc.assert(
      fc.property(seeds, (seed) => {
        const worn = appearancesOf(seed, "все").map(
          ({ model, values }) => `${model} ${values.hairColor}`,
        );
        expect(worn).toHaveLength(18);
        expect(mostCommon(worn)).toBe(1);
      }),
      { numRuns: 100 },
    );
  });
});

// Scenario: scene/crew-variety / Набор без черт
test("Набор без черт: все работники выглядят одинаково", () => {
  const workers = enterWith("blocks", 3).filter(({ role }) => role === "worker");
  expect(workers.map(({ appearance }) => appearance)).toEqual([undefined, undefined, undefined]);
});
