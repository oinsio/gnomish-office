import { describe, expect, test } from "vitest";
import { completeSet } from "../../../tests/fixtures/set-folders.ts";
import { buildModelSet } from "./model-set.ts";

const model = (file: string, parts: string[] = []) => ({ file, license: "own", parts });

const wardrobe = [
  "Shirt-linen-boy",
  "Shirt-knit-boy",
  "Shirt-linen-elder",
  "Shirt-knit-elder",
  "Boots-brass",
  "Boots-fur",
  "Hair-crop",
  "Hair-wave",
];

/** Модели, черты и вещи роли маленького набора. Каждый тест портит что-то одно. */
const smallCrew = () => ({
  shelves: ["wardrobe"],
  models: {
    boy: { figure: "boy", hairdos: ["crop", "wave"] },
    sage: { figure: "elder", hairdos: ["crop"] },
  } as Record<string, object>,
  traits: {
    hairdo: { values: ["crop", "wave"], part: "Hair-{value}" },
    shirt: { values: ["linen", "knit"], part: "Shirt-{value}-{figure}" },
    boots: { values: ["brass", "fur", "off"], none: "off", part: "Boots-{value}" },
  } as Record<string, object>,
});

/** Полный набор с такими гномами. У ролей нет своих моделей, потому что модели общие. */
function setWith(
  gnomes: object,
  { outfit = {}, parts = wardrobe }: { outfit?: object; parts?: string[] } = {},
) {
  const folder = completeSet();
  const { actors } = folder.description;
  for (const role of ["worker", "judge", "arbiter"]) actors[role] = {};
  actors.judge = { outfit };
  return {
    ...folder,
    description: { ...folder.description, gnomes },
    built: { boy: model("/boy"), sage: model("/sage"), wardrobe: model("/wardrobe", parts) },
  };
}
const building =
  (...settings: Parameters<typeof setWith>) =>
  () =>
    buildModelSet(setWith(...settings));

describe("Модели гномов и черты в наборе", () => {
  // Scenario: scene/gnome-appearance / Причёску добавили данными
  test("Причёску добавили данными", () => {
    const crew = smallCrew();
    crew.traits.hairdo = { values: ["crop", "wave", "mohawk"], part: "Hair-{value}" };
    crew.models.boy = { figure: "boy", hairdos: ["crop", "wave", "mohawk"] };
    const { gnomes } = buildModelSet(setWith(crew, { parts: [...wardrobe, "Hair-mohawk"] }));
    expect(gnomes?.traits.hairdo?.values).toEqual(["crop", "wave", "mohawk"]);
  });

  // Scenario: scene/gnome-appearance / Причёску добавили данными
  test("Причёску дописали в данные, а части в файле нет", () => {
    const crew = smallCrew();
    crew.traits.hairdo = { values: ["crop", "wave", "mohawk"], part: "Hair-{value}" };
    crew.models.boy = { figure: "boy", hairdos: ["crop", "wave", "mohawk"] };
    expect(building(crew)).toThrow(/^Набор robots: .*«причёска».*mohawk.*boy$/);
  });

  // Scenario: scene/gnome-appearance / Гномы двух наборов
  test("Набор назвал модели гномов, но ни одной черты", () => {
    const models = { boy: { figure: "boy", hairdos: [] } };
    expect(buildModelSet(setWith({ models })).gnomes?.models).toHaveProperty("boy.file", "/boy");
  });

  // Scenario: scene/gnome-appearance / Гномы двух наборов
  test("Набор назвал черты, но ни одной модели гномов: у каждой роли своя модель", () => {
    const folder = completeSet();
    const gnomes = { traits: { boots: { values: ["fur"] } } };
    const set = buildModelSet({ ...folder, description: { ...folder.description, gnomes } });
    expect(set.gnomes).toBeUndefined();
    expect(set.passports.worker.file).toBe("/models/sofa.glb");
  });

  test("Роль назвала свою модель, хотя модели гномов уже есть", () => {
    const folder = setWith(smallCrew());
    folder.description.actors.worker = { file: "sofa.glb", license: "own" };
    expect(() => buildModelSet(folder)).toThrow(/^Набор robots: .*«работник».*свою модель/);
  });
});

/** Испорченные записи. Они встают на место верных. */
type Spoiled = { models?: object; traits?: object };

describe("Набор назвал то, чего нет в моделях", () => {
  // Scenario: scene/gnome-appearance / Набор гномов испорчен
  test.each([
    ["модели нет в описи", { models: { troll: { figure: "boy", hairdos: ["crop"] } } }, "troll"],
    [
      "у значения нет части",
      { traits: { boots: { values: ["brass", "sandals"], part: "Boots-{value}" } } },
      "«ботинки».*sandals",
    ],
    [
      "значение названо дважды",
      { traits: { boots: { values: ["fur", "fur"], part: "Boots-{value}" } } },
      "«ботинки».*fur.*дважды",
    ],
    ["причёсок у модели нет", { models: { boy: { figure: "boy", hairdos: [] } } }, "boy.*причёска"],
    ["незнакомая причёска", { models: { boy: { figure: "boy", hairdos: ["bob"] } } }, "boy.*bob"],
    [
      "нет рисунка на картинке",
      { traits: { iris: { values: ["blue", "red"], sheet: [["blue"]] } } },
      "«цвет глаз».*red",
    ],
  ])("Не годится: %s", (_case, { models = {}, traits = {} }: Spoiled, named) => {
    const crew = smallCrew();
    Object.assign(crew.models, models);
    Object.assign(crew.traits, traits);
    expect(building(crew)).toThrow(new RegExp(`^Набор robots: .*${named}`));
  });

  // Scenario: scene/gnome-appearance / Набор гномов испорчен
  test("У рубашки нет части только для одной фигуры", () => {
    const parts = wardrobe.filter((part) => part !== "Shirt-knit-elder");
    expect(building(smallCrew(), { parts })).toThrow(
      /^Набор robots: .*«рубашка».*knit нет части у моделей sage$/,
    );
  });

  // Scenario: scene/gnome-appearance / Набор гномов испорчен
  test.each([
    ["значения нет в наборе", { shirt: ["kilt"] }, "«рубашка».*kilt"],
    ["черты нет в наборе", { шляпа: ["top"] }, "шляпа"],
    ["роль не оставила значений", { shirt: [] }, "«рубашка»"],
  ])("Вещи роли не годятся: %s", (_case, outfit, named) => {
    expect(building(smallCrew(), { outfit })).toThrow(
      new RegExp(`^Набор robots: роль «судья».*${named}`),
    );
  });

  // Scenario: scene/gnome-appearance / Набор гномов из репозитория годится
  test("Верный набор годится", () => {
    expect(building(smallCrew(), { outfit: { shirt: ["knit"] } })).not.toThrow();
  });
});
