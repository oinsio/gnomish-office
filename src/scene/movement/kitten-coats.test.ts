import { describe, expect, test } from "vitest";
import { openCrew } from "../../../tests/fixtures/crew-in-hall.ts";
import { atStation, restingOnly } from "../../../tests/fixtures/situations.ts";

const fourCoats = ["ginger", "grey", "black", "white"];
const checks = {
  progress: "verifying",
  checkers: [{ keeper: "kitten", activity: "checking" }],
} as const;
/** На этих участках котёнок проверяет, а отдыхать положено стольким. */
const kittensAt = (stationCount: number, resting = 0) => ({
  tasksAtStations: Array.from({ length: stationCount }, (_, index) =>
    atStation(`${170 + index}`, index, checks),
  ),
  resting: restingOnly({ kitten: resting }),
});

type Wardrobe = { coats?: string[]; coatOrder?: string[]; chance?: () => number };
/** Цех с пределом 30: лежанок в нём больше пяти. */
const openWith = (
  { coats = fourCoats, coatOrder = [], chance = () => 0 }: Wardrobe,
  situation: ReturnType<typeof kittensAt>,
) => openCrew(6, situation, 30, { coats, coatOrder, chance });
const coatsIn = (hall: ReturnType<typeof openCrew>) =>
  hall.ofRole("kitten").map(({ coat }) => coat ?? "нет окраса");

describe("Окрас нового котёнка", () => {
  // Scenario: scene/kitten-coats / Котята приходят по очереди
  // Scenario: ui/look-settings / Первым приходит котёнок из очереди
  test("Котята приходят по очереди", () => {
    const hall = openWith({ coatOrder: ["black", "grey"] }, kittensAt(0, 2));
    expect(coatsIn(hall)).toEqual(["black", "grey"]);
    expect(hall.actions()).toEqual(["sleep", "sleep"]);
  });

  // Scenario: scene/kitten-coats / Котята приходят по очереди
  test("В очереди все четыре окраса, а котят пять: пятый получает любой", () => {
    const coatOrder = ["white", "black", "grey", "ginger"];
    const hall = openWith({ coatOrder, chance: () => 0.99 }, kittensAt(0, 5));
    expect(coatsIn(hall)).toEqual(["white", "black", "grey", "ginger", "white"]);
  });

  // Scenario: scene/kitten-coats / Очередь короче, чем котят
  test("Очередь короче, чем котят", () => {
    const hall = openWith({ coatOrder: ["white"], chance: () => 0.5 }, kittensAt(0, 3));
    expect(coatsIn(hall)).toEqual(["white", "grey", "black"]);
  });

  // Scenario: scene/kitten-coats / Очереди нет
  test.each([
    [0, ["ginger", "grey", "black", "white"]],
    [0.99, ["white", "black", "grey", "ginger"]],
  ])("Очереди нет: случай %d", (number, expected) => {
    const open = () => openWith({ chance: () => number }, kittensAt(0, 4));
    expect(coatsIn(open())).toEqual(expected);
    expect(coatsIn(open())).toEqual(expected);
  });

  // Scenario: scene/kitten-coats / Котёнок из двери получает свободный окрас
  test("Котёнок из двери получает свободный окрас", () => {
    const hall = openWith({ coatOrder: ["black", "grey", "white"] }, kittensAt(2));
    expect(coatsIn(hall)).toEqual(["black", "grey"]);
    hall.learn(kittensAt(3));
    hall.waitUntil(() => hall.ofRole("kitten").length === 3);
    expect(coatsIn(hall)).toEqual(["black", "grey", "white"]);
  });

  // Scenario: scene/kitten-coats / Котёнок из двери получает свободный окрас
  test("Котёнок очередного окраса ушёл, и новый снова получает этот окрас", () => {
    const hall = openWith({ coatOrder: ["black"] }, kittensAt(0, 1));
    hall.learn(kittensAt(0, 0));
    hall.waitUntil(() => hall.ofRole("kitten").length === 0);
    hall.learn(kittensAt(0, 1));
    hall.crew.advance(1 / 60);
    expect(coatsIn(hall)).toEqual(["black"]);
  });

  // Scenario: scene/kitten-coats / Окрасы кончились
  test("Окрасы кончились", () => {
    const hall = openWith({ coats: ["ginger", "grey"], chance: () => 0.6 }, kittensAt(2));
    expect(coatsIn(hall)).toEqual(["grey", "ginger"]);
    hall.learn(kittensAt(3));
    hall.waitUntil(() => hall.ofRole("kitten").length === 3);
    expect(coatsIn(hall)).toEqual(["grey", "ginger", "grey"]);
  });

  // Scenario: scene/kitten-coats / В наборе один окрас
  test("В наборе один окрас", () => {
    const hall = openWith({ coats: ["tabby"] }, kittensAt(0, 2));
    expect(coatsIn(hall)).toEqual(["tabby", "tabby"]);
  });

  // Scenario: scene/kitten-coats / Котята приходят по очереди
  test("Всех заново поставили на места: котята в цехе окраса не меняют", () => {
    let number = 0;
    const hall = openWith({ chance: () => number }, kittensAt(0, 2));
    const before = coatsIn(hall);
    number = 0.99;
    hall.crew.placeAtOnce();
    expect(coatsIn(hall)).toEqual(before);
    hall.rebuild(5, kittensAt(0, 2));
    expect(coatsIn(hall)).toEqual(before);
  });

  test("У остальных персонажей окраса нет", () => {
    const hall = openCrew(3, { resting: restingOnly({ worker: 1, judge: 1, arbiter: 1 }) });
    expect(hall.crew.characters().map(({ coat }) => coat)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe("Очередь называет чужой окрас", () => {
  // Scenario: scene/kitten-coats / В очереди окрас другого набора
  test("В очереди окрас другого набора", () => {
    const hall = openWith({ coatOrder: ["dragon", "white", "white"] }, kittensAt(0, 1));
    expect(coatsIn(hall)).toEqual(["white"]);
  });
});
