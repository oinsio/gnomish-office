import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { setNamed } from "../../../tests/fixtures/hall-gnome.ts";
import type { Action, ActorRole } from "../roles.ts";
import type { Acting } from "./model-passport.ts";
import { hiddenParts } from "./part-switches.ts";

const gnomeNames = ["boy", "girl", "blonde", "brunette", "elder", "sage", "jolly"];
const setsFolder = join(import.meta.dirname, "../model-sets");

describe("Гномы наборов репозитория", () => {
  // Scenario: scene/gnome-appearance / Гномы двух наборов
  test("Гномы двух наборов", () => {
    const counted = ["gnomes", "blocks"].map((code) => {
      const { models = {}, traits = {} } = setNamed(code).gnomes ?? {};
      return { models: Object.keys(models), traits: Object.keys(traits).length };
    });
    expect(counted).toEqual([
      { models: gnomeNames, traits: 10 },
      { models: [], traits: 0 },
    ]);
  });

  // Scenario: scene/gnome-appearance / Значения черт набора гномов
  test.each([
    ["hairdo", 12],
    ["hairColor", 11],
    ["iris", 9],
    ["goggles", 3],
    ["glass", 6],
    ["shirt", 8],
    ["apron", 9],
    ["back", 2],
    ["gloves", 2],
    ["boots", 5],
  ] as const)("Значений черты %s: %d", (trait, count) => {
    expect(setNamed("gnomes").gnomes?.traits[trait]?.values).toHaveLength(count);
  });

  // Scenario: scene/gnome-appearance / Вещи каждой роли
  // Scenario: scene/gnome-appearance / Работнику жилет не положен
  test.each([
    [
      "worker",
      {
        shirt: ["linen", "wrap", "plaid", "work", "knit", "rib"],
        apron: ["medal", "gear", "pocket", "denim", "valve", "trim"],
        back: ["off"],
      },
    ],
    ["judge", { shirt: ["vest"], apron: ["measure"], back: ["off"] }],
    ["arbiter", { shirt: ["navy"], apron: ["off"], back: ["tube"] }],
  ] as const)("Вещи роли %s. Остальные черты она не ограничивает", (role, outfit) => {
    expect(setNamed("gnomes").passports[role].outfit).toEqual(outfit);
  });

  // Scenario: scene/gnome-appearance / Причёски модели
  test.each([
    [
      ["girl", "blonde", "brunette"],
      ["high", "loose", "low", "braids", "bun", "bob"],
    ],
    [
      ["boy", "elder", "sage", "jolly"],
      ["flame", "tousled", "swept", "wave", "crop", "topknot"],
    ],
  ])("Причёски моделей %s", (names, hairdos) => {
    const models = setNamed("gnomes").gnomes?.models;
    expect(names.map((name) => models?.[name]?.hairdos)).toEqual(names.map(() => hairdos));
  });

  // Scenario: scene/model-sets / Лицензию готовой модели называет опись
  test("Лицензию каждой готовой модели называет опись", () => {
    const { gnomes, passports } = setNamed("gnomes");
    const sources = [
      ...Object.values(gnomes?.models ?? {}),
      ...(gnomes?.shelves ?? []),
      passports.kitten.common,
    ];
    expect(sources.map((source) => [source?.built, source?.license])).toEqual(
      [...gnomeNames, "wardrobe", "hairdos", "kitten"].map((name) => [name, "own"]),
    );
  });
});

const fists = { leftHand: "Gnome_Hand-fist-l", rightHand: "Gnome_Hand-fist-r" };
const openHands = { leftHand: "Gnome_Hand-open-l", rightHand: "Gnome_Hand-open-r" };
const thumbUp = { ...fists, rightHand: "Gnome_Hand-thumb-r" };
const holdingPencil = "Gnome_Hand-write-r";
const holdingScrewdriver = "Gnome_Hand-turn-r";

describe("Движения набора «Гномы и котята»", () => {
  const actingOf = (role: ActorRole): Acting => setNamed("gnomes").passports[role];

  /** Движения действия и ладони, которые при них видны. */
  const shownBy = (role: ActorRole, action: Action) =>
    actingOf(role).motions[action]?.map((motion) => {
      const switches = actingOf(role).switches ?? {};
      const hidden = hiddenParts(switches, motion);
      const visible = (group: string) => switches[group]?.filter((part) => !hidden.includes(part));
      return [motion.motion, visible("leftHand")?.join(), visible("rightHand")?.join()];
    });

  // Scenario: scene/model-actions / Движения ролей
  test.each([
    ["worker", "stand", "Idle", fists],
    ["worker", "walk", "Walking_A", fists],
    ["worker", "carryCube", "Carry", openHands],
    ["worker", "restSitting", "Rest", openHands],
    ["worker", "waitAtCube", "Idle", fists],
    ["judge", "stand", "Idle", fists],
    ["judge", "walk", "Walking_A", fists],
    ["judge", "restSitting", "Rest", openHands],
    ["judge", "check", "Judge", { ...fists, rightHand: holdingPencil }],
    ["judge", "approve", "Approve", thumbUp],
    ["judge", "refuse", "Refuse", openHands],
    ["arbiter", "stand", "Idle", fists],
    ["arbiter", "walk", "Walking_A", fists],
    ["arbiter", "restSitting", "Rest", openHands],
    ["arbiter", "choose", "Consult", fists],
    ["arbiter", "approve", "Approve", thumbUp],
    ["arbiter", "refuse", "Refuse", openHands],
  ] as const)("Роль %s, действие %s: движение %s", (role, action, motion, hands) => {
    expect(shownBy(role, action)).toEqual([[motion, hands.leftHand, hands.rightHand]]);
  });

  // Scenario: scene/model-actions / Движения ролей
  // Scenario: scene/model-actions / Правая ладонь у каждого инструмента своя
  test.each([
    ["workAtBench", ""],
    ["workOnFloor", "_Floor"],
  ] as const)("Правая ладонь у каждого инструмента своя: %s", (action, ending) => {
    expect(shownBy("worker", action)).toEqual([
      [`Hammer${ending}`, openHands.leftHand, fists.rightHand],
      [`Screw${ending}`, openHands.leftHand, holdingScrewdriver],
      [`Solder${ending}`, openHands.leftHand, holdingPencil],
    ]);
  });

  // Scenario: scene/model-actions / Движения ролей
  test.each([
    [
      "worker",
      ["stand", "walk", "carryCube", "workAtBench", "workOnFloor", "restSitting", "waitAtCube"],
    ],
    ["judge", ["stand", "walk", "restSitting", "check", "approve", "refuse"]],
    ["arbiter", ["stand", "walk", "restSitting", "choose", "approve", "refuse"]],
  ] as const)("Роль %s не называет лишних действий", (role, actions) => {
    expect(Object.keys(actingOf(role).motions).sort()).toEqual([...actions].sort());
  });

  // Scenario: scene/model-actions / Движения котёнка
  test("Движения котёнка", () => {
    expect(actingOf("kitten").motions).toEqual({
      stand: [{ motion: "idle" }],
      walk: [{ motion: "walk" }],
      check: [{ motion: "idle_alt" }],
      approve: [{ motion: "jump" }],
      refuse: [{ motion: "hit" }],
      sleep: [{ motion: "sleep" }],
      jump: [{ motion: "jump" }],
    });
  });
});

describe("Котёнок набора «Гномы и котята»", () => {
  // Scenario: scene/model-sets / Набор берёт готовую модель проекта
  test("Набор берёт готовую модель проекта", () => {
    expect(setNamed("gnomes").passports.kitten.common?.built).toBe("kitten");
    expect(readdirSync(join(setsFolder, "gnomes/models"))).not.toContain("kitten.glb");
  });

  // Scenario: scene/model-sets / Все окрасы заданы краской
  test("Все окрасы заданы краской", () => {
    const { coats } = setNamed("gnomes").passports.kitten;
    expect(coats.every(({ built, paint }) => built === "kitten" && paint)).toBe(true);
    expect(coats.filter(({ paint }) => paint?.curl).map(({ code }) => code)).toEqual(["curl"]);
  });

  // Scenario: scene/model-sets / Окрасы двух наборов
  test("Окрасы идут в порядке спецификации", () => {
    expect(setNamed("gnomes").passports.kitten.coats.map(({ code }) => code)).toEqual([
      "pied",
      "pale-calico",
      "curl",
      "ginger",
      "grey-tabby",
      "black-spotted",
      "black",
      "brown-tabby",
      "white",
      "calico",
      "smoky",
      "siamese",
      "tortoiseshell",
      "grey-spotted",
      "tuxedo",
    ]);
  });
});
