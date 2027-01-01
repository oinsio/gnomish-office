import { describe, expect, test } from "vitest";
import { completeSet, withPassport } from "../../../tests/fixtures/set-folders.ts";
import { buildModelSet } from "./model-set.ts";
import { setFolders } from "./repository-sets.ts";

// Scenario: scene/model-sets / Оба набора полные
test("Полный набор собирается: код, паспорта с адресами файлов и тексты", () => {
  const set = buildModelSet(withPassport("sofa", { file: "sofa.glb", license: "own", scale: 2 }));
  expect(set.code).toBe("robots");
  expect(set.passports.sofa).toEqual({
    file: "/models/sofa.glb",
    license: "own",
    scale: 2,
    accentParts: [],
    seatHeight: 0,
  });
  expect(set.texts.en).toMatchObject({ name: "Robots" });
});

// Scenario: scene/model-sets / Оба набора полные
test("Набор называет вид подписей на полу", () => {
  expect(buildModelSet(completeSet()).stationLabelStyle).toBe("painted");
});

// Scenario: scene/model-sets / Оба набора полные
test("Незнакомый вид подписей: набор не собирается", () => {
  const { description, ...folder } = completeSet();
  const unknownStyle = { ...folder, description: { ...description, stationLabel: "neon" } };
  expect(() => buildModelSet(unknownStyle)).toThrow("Набор robots описан неверно");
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

describe("Окрасы котёнка", () => {
  const coat = (code: string, changes: object = {}) => ({
    code,
    file: "tabby.glb",
    license: "own",
    ...changes,
  });

  // Scenario: scene/model-sets / Новый набор приносит свои окрасы
  test("Окрасы стоят по порядку паспорта, а вместо файлов у них адреса", () => {
    expect(buildModelSet(completeSet()).passports.kitten).toEqual({
      scale: 1,
      motions: {},
      coats: [
        { code: "tabby", file: "/models/tabby.glb", license: "own" },
        { code: "siamese", file: "/models/siamese.glb", license: "CC0-1.0" },
      ],
    });
  });

  // Scenario: scene/model-sets / Паспорт котёнка испорчен
  test.each([
    ["окрасов нет", [], "«котёнок»"],
    ["два окраса с одним кодом", [coat("tabby"), coat("tabby")], "tabby"],
    ["нет файла окраса", [coat("tabby"), coat("siamese", { file: "no.glb" })], "siamese"],
    ["у окраса нет лицензии", [coat("tabby"), coat("siamese", { license: undefined })], "siamese"],
  ])("Не годится: %s", (_case, coats, named) => {
    expect(() => buildModelSet(withPassport("kitten", { coats }))).toThrow(
      new RegExp(`^Набор robots: .*«котёнок».*${named === "«котёнок»" ? "" : named}`),
    );
  });

  // Scenario: scene/model-sets / Паспорт котёнка испорчен
  test.each([
    ["в названии одни пробелы", { tabby: "Tabby", siamese: " " }],
    ["названия нет совсем", { tabby: "Tabby" }],
  ])("У окраса нет английского названия: %s", (_case, coats) => {
    const folder = completeSet();
    Object.assign(folder.texts.en, { coats });
    expect(() => buildModelSet(folder)).toThrow(
      "Набор robots: нет английского названия окраса siamese",
    );
  });
});

/** Котёнок, которого красят по общей модели. */
const paintedKitten = (paint: object, coat: object = {}) => ({
  built: "cat",
  painting: {
    materials: { pelt: "Pelt", strands: "Fur", eyes: "Eye" },
    eyeSheet: [["green", "amber"], ["blue"]],
    curlTail: "Curl",
    plainTail: "Tufts",
    tailBones: ["Low", "High"],
    ear: { at: [0, 1, 0], face: [0, 0, 1], up: [0, 1, 0], length: 1, width: 1 },
  },
  coats: [
    { code: "tabby", paint },
    { code: "siamese", paint: { fur: "#ffffff" }, ...coat },
  ],
});

const cat = { file: "/built/cat.glb", license: "own", parts: [] };

/** Набор с готовой моделью `cat` и таким котёнком. */
const withKitten = (kitten: object, built: object = { cat }) => ({
  ...withPassport("kitten", kitten),
  built: built as ReturnType<typeof completeSet>["built"],
});
const gapOf = (folder: Parameters<typeof buildModelSet>[0]) => () => buildModelSet(folder);

describe("Готовая модель проекта", () => {
  // Scenario: scene/model-sets / Набор берёт готовую модель проекта
  test("Адрес и лицензию готовой модели даёт опись", () => {
    const { kitten } = buildModelSet(withKitten(paintedKitten({ fur: "#ee9a48" }))).passports;
    expect(kitten.common).toEqual({ file: "/built/cat.glb", license: "own", built: "cat" });
    expect(kitten.coats[0]).toMatchObject({ code: "tabby", built: "cat" });
  });

  const painted = paintedKitten({ fur: "#ee9a48" });

  // Scenario: scene/model-sets / Паспорт называет готовую модель, которой нет в описи
  // Scenario: scene/model-sets / Паспорт называет и файл, и готовую модель
  // Scenario: scene/model-sets / Паспорт готовой модели называет лицензию сам
  // Scenario: scene/model-sets / У готовой модели в описи чужая лицензия
  test.each([
    ["модели нет в описи", { ...painted, built: "puppy" }, { cat }, "puppy"],
    ["описи моделей нет", painted, {}, "cat"],
    ["названы файл и готовая модель", { ...painted, file: "tabby.glb" }, { cat }, "tabby.glb"],
    ["паспорт сам назвал лицензию", { ...painted, license: "own" }, { cat }, "license"],
    ["чужая лицензия", painted, { cat: { ...cat, license: "CC-BY-NC-4.0" } }, "CC-BY-NC-4.0"],
  ])("Не годится: %s", (_case, kitten, built, named) => {
    expect(gapOf(withKitten(kitten, built))).toThrow(
      new RegExp(`^Набор robots: .*«котёнок».*${named}`),
    );
  });
});

describe("Окрас задан краской", () => {
  // Scenario: scene/model-sets / Окрас задан неверно
  // Scenario: scene/model-sets / Краска называет цвет глаз, которого нет
  test.each([
    ["нет ни файла, ни краски", { fur: "#ffffff" }, { paint: undefined }, "siamese"],
    ["и файл, и краска", { fur: "#ffffff" }, { file: "tabby.glb", license: "own" }, "siamese"],
    ["нет цвета шерсти", { stripes: "#ffffff" }, {}, "tabby.*fur"],
    ["цвет записан не так", { fur: "red" }, {}, "tabby.*fur"],
    ["белого меньше нуля", { fur: "#ffffff", white: -0.01 }, {}, "tabby.*white"],
    ["белого больше единицы", { fur: "#ffffff", white: 1.01 }, {}, "tabby.*white"],
    ["незнакомый цвет глаз", { fur: "#ffffff", eyes: "purple" }, {}, "tabby.*purple"],
  ])("Не годится: %s", (_case, paint, coat, named) => {
    expect(gapOf(withKitten(paintedKitten(paint, coat)))).toThrow(
      new RegExp(`^Набор robots: .*«котёнок».*${named}`),
    );
  });

  // Scenario: scene/model-sets / Окрас задан неверно
  test.each([0, 1])("Белого %d: окрас годится", (white) => {
    expect(gapOf(withKitten(paintedKitten({ fur: "#ffffff", white })))).not.toThrow();
  });

  // Scenario: scene/model-sets / Окрас задан неверно
  test("Краска есть, а общей модели нет", () => {
    const { built: _none, ...kitten } = paintedKitten({ fur: "#ffffff" });
    expect(gapOf(withKitten(kitten))).toThrow(/^Набор robots: .*tabby.*общей модели/);
  });
});

/** Коды окрасов по порядку. */
const coatsOf = (code: string) =>
  setFolders
    .filter(({ name }) => name === code)
    .flatMap((folder) => buildModelSet(folder).passports.kitten.coats.map((coat) => coat.code));

// Scenario: scene/model-sets / Окрасы двух наборов
test("Окрасы двух наборов", () => {
  expect(coatsOf("blocks")).toEqual(["ginger", "grey", "black", "white"]);
  expect(coatsOf("gnomes")).toHaveLength(15);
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

  /** Паспорт работника с двумя группами сменных частей. */
  const switchingWorker = (parts: object | undefined, switches: object | undefined) =>
    withPassport("worker", {
      file: "sofa.glb",
      license: "own",
      motions: { carryCube: [{ motion: "Carry", parts }] },
      switches,
    });
  const hands = { left: ["Fist-l", "Open-l"], right: ["Fist-r", "Open-r"] };

  // Scenario: scene/model-actions / Сменные части названы неверно
  test.each([
    ["группы нет", { tail: "Tip" }, hands, "Carry.*tail"],
    ["части нет в группе", { left: "Wave-l" }, hands, "Wave-l.*left"],
    ["часть в двух группах", {}, { ...hands, right: ["Fist-l"] }, "Fist-l"],
    ["пустая группа", {}, { left: [] }, "left"],
  ])("Сменные части не годятся: %s", (_case, parts, switches, named) => {
    expect(gapOf(switchingWorker(parts, switches))).toThrow(
      new RegExp(`^Набор robots: .*«работник».*${named}`),
    );
  });

  // Scenario: scene/model-actions / Сменные части названы неверно
  test.each([
    ["групп нет", undefined, undefined],
    ["движение назвало часть своей группы", { left: "Open-l" }, hands],
  ])("Сменные части годятся: %s", (_case, parts, switches) => {
    expect(gapOf(switchingWorker(parts, switches))).not.toThrow();
  });
});
