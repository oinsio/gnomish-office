import { expect, test } from "vitest";
import { describeCostume } from "./gnome-costume.ts";
import type { GnomeCrew } from "./gnome-crew.ts";

const noRules = { extras: [], covers: {}, unseenWith: {}, cell: "{value}", tints: {} };

/** Гном с причёской, у которой чёлка бывает только под очками на лбу. */
const crew: GnomeCrew = {
  models: {
    boy: { figure: "boy", hairdos: ["crop"], file: "/boy.glb", license: "own" },
  },
  traits: {
    hairdo: {
      ...noRules,
      values: ["crop"],
      part: "Hair-{value}",
      extras: [
        { part: "Fringe-{value}", with: { goggles: ["head"] } },
        { part: "Curl-{value}-*", with: {} },
      ],
    },
    goggles: { ...noRules, values: ["head", "off"], none: "off", part: "Goggles-{value}" },
  },
  shelves: [],
  shelfParts: [
    "Hair-crop",
    "Fringe-crop",
    "Curl-crop-l",
    "Curl-crop-r",
    "Goggles-head",
    "Goggles-off",
  ],
};
const wornWith = (values: { hairdo?: string; goggles?: string }) =>
  describeCostume(crew, { model: "boy", values }).worn.map(({ part }) => part);

// Requirement: scene/gnome-appearance / Гном одет по облику
test.each([
  ["очки на лбу", { hairdo: "crop", goggles: "head" }, ["Fringe-crop", "Goggles-head"]],
  ["очков нет", { hairdo: "crop", goggles: "off" }, []],
  ["об очках облик молчит", { hairdo: "crop" }, []],
])("Добавочная часть видна только с подходящей вещью: %s", (_case, values, added) => {
  const always = ["Hair-crop", "Curl-crop-l", "Curl-crop-r"];
  expect(wornWith(values).sort()).toEqual([...always, ...added].sort());
});
