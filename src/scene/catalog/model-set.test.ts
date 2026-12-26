import { describe, expect, test } from "vitest";
import { completeSet, withPassport } from "../../../tests/fixtures/set-folders.ts";
import { buildModelSet } from "./model-set.ts";

// Scenario: scene/model-sets / Оба набора полные
test("Полный набор собирается: код, паспорта с адресами файлов и тексты", () => {
  const set = buildModelSet(withPassport("sofa", { file: "sofa.glb", license: "own", scale: 2 }));
  expect(set.code).toBe("robots");
  expect(set.passports.sofa).toEqual({
    file: "/models/sofa.glb",
    license: "own",
    scale: 2,
    accentParts: [],
  });
  expect(set.texts.en).toMatchObject({ name: "Robots" });
});

const roles = [
  ["floor", "пол"],
  ["wall", "стена"],
  ["window", "окно"],
  ["doorway", "дверной проём"],
  ["workbench", "верстак"],
  ["sofa", "диван"],
  ["armchair", "кресло"],
  ["catBed", "лежанка"],
  ["arbiterSeat", "место арбитра"],
  ["waitingRug", "ковёр зоны ожидания"],
  ["statusSign", "вывеска"],
  ["banner", "знамя"],
  ["taskCube", "куб"],
  ["escalationSign", "знак вопроса"],
  ["infraSign", "знак сбоя"],
  ["checkpointSign", "знак контрольной точки"],
  ["worker", "работник"],
  ["judge", "судья"],
  ["arbiter", "арбитр"],
  ["kitten", "котёнок"],
] as const;

// Scenario: scene/model-sets / В наборе нет паспорта роли
test.each(roles)("В наборе нет паспорта роли %s", (role, name) => {
  expect(() => buildModelSet(withPassport(role, undefined))).toThrow(
    `Набор robots: нет паспорта роли «${name}»`,
  );
});

// Scenario: scene/model-sets / Паспорт называет файл, которого нет
test("Паспорт называет файл, которого нет", () => {
  const folder = withPassport("sofa", { file: "missing.glb", license: "own" });
  expect(() => buildModelSet(folder)).toThrow(
    "Набор robots: паспорт роли «диван» называет файл missing.glb, а его нет в папке models",
  );
});

// Scenario: scene/model-sets / Лицензия не подходит
test.each(["CC0-1.0", "own"])("Лицензия %s подходит", (license) => {
  const folder = withPassport("workbench", { file: "sofa.glb", license });
  expect(buildModelSet(folder).passports.workbench.license).toBe(license);
});

// Scenario: scene/model-sets / Лицензия не подходит
test.each([undefined, "", "CC-BY-NC-4.0"])("Лицензия не подходит: %s", (license) => {
  const folder = withPassport("workbench", { file: "sofa.glb", license });
  expect(() => buildModelSet(folder)).toThrow(/^Набор robots: .*«верстак».*license/m);
});

// Scenario: scene/model-sets / В наборе нет фразы для состояния
test.each(["draining", "stopping", "stopped", "unresponsive", "unknown"])(
  "В наборе нет английской фразы для состояния %s",
  (status) => {
    const folder = completeSet();
    folder.texts.en.phrases[status] = {};
    expect(() => buildModelSet(folder)).toThrow(
      `Набор robots: нет английской фразы для состояния ${status}`,
    );
  },
);

// Scenario: scene/model-sets / Оба набора полные
test("В наборе нет английского названия", () => {
  const folder = completeSet();
  folder.texts.en.name = "";
  expect(() => buildModelSet(folder)).toThrow("Набор robots: нет английского названия");
});

test("Названы все пропуски сразу", () => {
  const folder = withPassport("sofa", undefined);
  folder.texts.en.phrases.stopped = {};
  expect(() => buildModelSet(folder)).toThrow(/«диван».*\n.*stopped/);
});

test("Код набора спорит с названием папки", () => {
  expect(() => buildModelSet({ ...completeSet(), name: "other" })).toThrow(
    "Папка набора other называет в поле code другой набор: robots",
  );
});

test("Описание набора написано не по форме", () => {
  const folder = { ...completeSet(), description: { code: "robots", props: {} } };
  expect(() => buildModelSet(folder)).toThrow(/^Набор robots описан неверно.*actors/s);
});

test("Незнакомое состояние в текстах набора", () => {
  const folder = { ...completeSet(), texts: { en: { name: "Robots", phrases: { sleeping: {} } } } };
  expect(() => buildModelSet(folder)).toThrow(/^Тексты набора robots записаны неверно.*sleeping/s);
});

describe("Движения персонажа", () => {
  const workerWith = (motions: unknown) =>
    withPassport("worker", { file: "sofa.glb", license: "own", motions });

  // Scenario: scene/model-actions / Паспорта обоих наборов годятся
  test("Паспорт называет для действия несколько движений и части", () => {
    const motions = { workAtBench: [{ motion: "Hammer", part: "Mallet" }, { motion: "Screw" }] };
    expect(buildModelSet(workerWith(motions)).passports.worker.motions).toEqual(motions);
  });

  // Scenario: scene/model-actions / Паспорта обоих наборов годятся
  test("Паспорт персонажа вовсе не называет действий", () => {
    expect(buildModelSet(workerWith(undefined)).passports.worker.motions).toEqual({});
  });

  // Scenario: scene/model-actions / Паспорт называет действие не из списка
  test.each([
    ["действие не из списка", { танцевать: [{ motion: "Idle" }] }, "танцевать"],
    ["пустой список движений", { walk: [] }, "walk"],
  ])("Не годится: %s", (_case, motions, named) => {
    expect(() => buildModelSet(workerWith(motions))).toThrow(
      new RegExp(`^Набор robots: .*«работник».*${named}`),
    );
  });

  // Scenario: scene/model-actions / Паспорт называет часть, которой нет в файле
  test("Паспорт предмета называет движения", () => {
    const motions = { stand: [{ motion: "Idle" }] };
    const folder = withPassport("sofa", { file: "sofa.glb", license: "own", motions });
    expect(() => buildModelSet(folder)).toThrow(/^Набор robots: .*«диван».*motions/);
  });
});
