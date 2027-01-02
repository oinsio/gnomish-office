import { Mesh, type MeshStandardMaterial } from "three";
import { beforeAll, describe, expect, test } from "vitest";
import { givePicture, pictureOf, useFakeCanvas } from "../../../tests/fixtures/built-models.ts";
import {
  appearanceOf,
  type HallGnome,
  openGnomeModels,
  setNamed,
  showGnome,
} from "../../../tests/fixtures/hall-gnome.ts";
import type { Trait } from "../roles.ts";
import type { SceneModels } from "./model-files.ts";

/** Размер картинок, которые тест даёт моделям вместо настоящих. */
const small = { width: 2, height: 2 };

let models: SceneModels;

beforeAll(async () => {
  useFakeCanvas();
  models = await openGnomeModels();
  const bodies = [...Object.values(models.gnomes).map(({ scene }) => scene), ...models.shelves];
  for (const body of bodies) {
    givePicture(body, "Hair", { map: pictureOf(small, (x) => [60 + x * 60, 40, 20]) });
    givePicture(body, "Eye", { map: pictureOf(small, () => [90, 90, 90]) });
    givePicture(body, "Glass", { map: pictureOf(small, () => [90, 90, 90]) });
  }
});

const figures = {
  boy: "boy",
  jolly: "boy",
  elder: "elder",
  sage: "elder",
  girl: "girl",
  blonde: "girl",
  brunette: "girl",
} as const;
const modelNames = Object.keys(figures) as (keyof typeof figures)[];

function materialOf(gnome: HallGnome, part: string): MeshStandardMaterial {
  const found = gnome.partNamed(part);
  if (!(found instanceof Mesh)) throw new Error(`У гнома нет части ${part}`);
  return found.material;
}

/** Место рисунка на общей картинке: доля ширины и доля высоты. */
const cellOf = (gnome: HallGnome, part: string) => materialOf(gnome, part).map?.offset.toArray();

describe("Гном одет по облику", () => {
  // Scenario: scene/gnome-appearance / Судья в жилете и коротком фартуке
  test.each([
    ["measure", ["Apron-measure-boy", "Shirt-vest-boy"]],
    ["off", ["Shirt-vest-boy"]],
  ])("Судья в жилете и коротком фартуке: фартук %s", (apron, parts) => {
    const gnome = showGnome(models, appearanceOf("boy", { shirt: "vest", apron }));
    expect(gnome.visibleParts("Shirt", "Apron", "Back")).toEqual(parts);
  });

  // Scenario: scene/gnome-appearance / Вещи сшиты на фигуру модели
  test.each(modelNames)("Вещи сшиты на фигуру модели: %s", (model) => {
    const gnome = showGnome(models, appearanceOf(model, { shirt: "navy", back: "tube" }));
    const figure = figures[model];
    expect(gnome.visibleParts("Shirt", "Back")).toEqual([
      `Back-tube-${figure}`,
      `Shirt-navy-${figure}`,
    ]);
  });

  const sewn = { shirt: "Shirt", apron: "Apron", gloves: "Gloves" } as const;
  // Scenario: scene/gnome-appearance / Вещи сшиты на фигуру модели
  test.each(
    modelNames.flatMap((model) =>
      (Object.keys(sewn) as (keyof typeof sewn)[]).map((trait) => ({ model, trait })),
    ),
  )("Каждое значение черты $trait видно у модели $model", ({ model, trait }) => {
    const values = setNamed("gnomes").gnomes?.traits[trait]?.values.filter((v) => v !== "off");
    const gnome = showGnome(models, appearanceOf(model));
    const seen = values?.map((value) => {
      gnome.next({ appearance: appearanceOf(model, { [trait]: value }) });
      return gnome.visibleParts(sewn[trait]);
    });
    expect(seen).toEqual(values?.map((value) => [`${sewn[trait]}-${value}-${figures[model]}`]));
  });

  // Scenario: scene/gnome-appearance / Вещи сшиты на фигуру модели
  test("Ботинки у всех фигур одни", () => {
    const gnome = showGnome(models, appearanceOf("elder", { boots: "plated" }));
    expect(gnome.visibleParts("Boots")).toEqual(["Boots-plated"]);
  });

  // Scenario: scene/gnome-appearance / Вещи сшиты на фигуру модели
  test.each([
    [{ hairdo: "braids", goggles: "off" }, ["Hair-braids", "Hair-braids-off", "Tie-braids"]],
    [{ hairdo: "braids", goggles: "eyes" }, ["Hair-braids", "Hair-braids-eyes", "Tie-braids"]],
    [{ hairdo: "loose", goggles: "head" }, ["Hair-loose", "Hair-loose-head"]],
  ])("Причёска подобрана к очкам: %o", (values, parts) => {
    const gnome = showGnome(models, appearanceOf("girl", values));
    const shown = gnome.visibleParts("Hair-", "Tie-").filter((part) => !part.includes("off-"));
    expect(shown).toEqual(parts);
  });

  // Scenario: scene/gnome-appearance / Гнома переодели
  test("Гнома переодели", () => {
    const gnome = showGnome(models, appearanceOf("girl", { boots: "brass" }));
    expect(gnome.visibleParts("Boots")).toEqual(["Boots-brass"]);
    gnome.next({ appearance: appearanceOf("girl", { boots: "fur" }) });
    expect(gnome.visibleParts("Boots")).toEqual(["Boots-fur"]);
  });

  // Scenario: scene/gnome-appearance / Гнома переодели
  test("Тот же облик показан дважды: лишних копий нет", () => {
    const appearance = appearanceOf("girl");
    const gnome = showGnome(models, appearance);
    const before = gnome.visibleParts("");
    gnome.next({ appearance });
    gnome.next({ appearance: appearanceOf("girl") });
    expect(gnome.visibleParts("")).toEqual(before);
  });

  // Scenario: scene/gnome-appearance / Гнома переодели
  test("Косы сменились пучком: прядей прежней причёски нет", () => {
    const gnome = showGnome(models, appearanceOf("girl", { hairdo: "braids" }));
    expect(gnome.partNamed("plait.l.0")).toBeDefined();
    gnome.next({ appearance: appearanceOf("girl", { hairdo: "bun" }) });
    expect(gnome.partNamed("plait.l.0")).toBeUndefined();
  });
});

describe("Цвет волос на гноме", () => {
  // Scenario: scene/gnome-appearance / Причёска красится вместе с бровями
  test("Причёска красится вместе с бровями", () => {
    const values = { hairdo: "braids", hairColor: "#e06a1c" };
    const gnome = showGnome(models, appearanceOf("girl", values));
    const plain = showGnome(models, appearanceOf("girl", { hairdo: "braids" }));
    const dyed = materialOf(gnome, "Gnome_Hair").map;
    expect(materialOf(gnome, "Hair-braids").map).toBe(dyed);
    expect(dyed).not.toBe(materialOf(plain, "Gnome_Hair").map);
  });

  // Scenario: scene/gnome-appearance / Гном без краски
  test("Гном без краски рядом с крашеным той же модели", () => {
    const own = models.gnomes.blonde?.scene.getObjectByName("Gnome_Hair") as Mesh;
    const picture = (own.material as MeshStandardMaterial).map;
    showGnome(models, appearanceOf("blonde", { hairColor: "#e06a1c" }));
    const gnome = showGnome(models, appearanceOf("blonde"));
    expect(materialOf(gnome, "Gnome_Hair").map).toBe(picture);
    expect(materialOf(gnome, "Hair-bun").map).toBe(picture);
  });

  // Scenario: scene/gnome-appearance / Гном без краски
  test("Краску смыли: волосы и голова снова как в файле модели", () => {
    const gnome = showGnome(models, appearanceOf("blonde"));
    const head = materialOf(gnome, "Gnome_Head");
    const hair = materialOf(gnome, "Gnome_Hair");
    gnome.next({ appearance: appearanceOf("blonde", { hairColor: "#e06a1c" }) });
    expect(materialOf(gnome, "Gnome_Head")).not.toBe(head);
    gnome.next({ appearance: appearanceOf("blonde") });
    expect(materialOf(gnome, "Gnome_Head")).toBe(head);
    expect(materialOf(gnome, "Gnome_Hair")).toBe(hair);
  });
});

describe("Глаза за очками", () => {
  const ownEyes = ["Gnome_Eyes", "Gnome_Lashes", "Gnome_Lids"];
  /** Веки это закрытые глаза. Пока гном не спит, их не видно. */
  const openEyes = ["Gnome_Eyes", "Gnome_Lashes"];
  const wearing = (goggles: string, glass = "blue") =>
    appearanceOf("girl", { iris: "hazel", glass, goggles });
  /** Рисунок `hazel` пятый в верхнем ряду из двух. */
  const hazel = [0.8, 0];

  // Scenario: scene/gnome-appearance / Где видны глаза
  test.each(["head", "off"])("Очки %s: видны собственные глаза", (goggles) => {
    const gnome = showGnome(models, wearing(goggles));
    expect(gnome.visibleParts(...ownEyes)).toEqual(openEyes);
    expect(cellOf(gnome, "Gnome_Eyes")).toEqual(hazel);
    expect(gnome.visibleParts("Goggles").filter((part) => part.endsWith("-eye"))).toEqual([]);
  });

  // Scenario: scene/gnome-appearance / Где видны глаза
  test.each([
    ["clear", "a9d3e2"],
    ["blue", "2fa9cc"],
    ["green", "58c050"],
    ["violet", "8f68e6"],
    ["yellow", "f4b636"],
    ["red", "ea5c44"],
  ])("Очки на глазах, стекло %s: виден глаз за стеклом этого цвета", (glass, color) => {
    const gnome = showGnome(models, wearing("eyes", glass));
    expect(gnome.visibleParts(...ownEyes)).toEqual([]);
    expect(gnome.visibleParts("Goggles-eyes-girl-eye")).toHaveLength(1);
    expect(cellOf(gnome, "Goggles-eyes-girl-eye")).toEqual(hazel);
    expect(materialOf(gnome, "Goggles-eyes-girl-eye").color.getHexString()).toBe(color);
  });

  // Scenario: scene/gnome-appearance / Где видны глаза
  test("Стекло берёт свой рисунок: для очков на лбу он во втором ряду", () => {
    const onHead = showGnome(models, wearing("head"));
    const onEyes = showGnome(models, wearing("eyes"));
    expect(cellOf(onEyes, "Goggles-eyes-girl-glass")).toEqual([1 / 6, 0]);
    expect(cellOf(onHead, "Goggles-head-girl-glass")).toEqual([1 / 6, 0.5]);
  });

  // Scenario: scene/gnome-appearance / Где видны глаза
  test("Очки подняли с глаз на лоб: собственные глаза снова видны", () => {
    const gnome = showGnome(models, wearing("eyes"));
    gnome.next({ appearance: wearing("head") });
    expect(gnome.visibleParts(...ownEyes)).toEqual(openEyes);
  });
});

describe("Вещь снята на время движения", () => {
  const arbiter = (values: Partial<Record<Trait, string>> = {}) =>
    appearanceOf("elder", { shirt: "navy", apron: "off", back: "tube", ...values });

  // Scenario: scene/gnome-appearance / Арбитр сел и снял тубус
  test("Арбитр сел и снял тубус", () => {
    const gnome = showGnome(models, arbiter(), { role: "arbiter" });
    gnome.next({ action: "walk" });
    expect(gnome.visibleParts("Back")).toEqual(["Back-tube-elder"]);
    gnome.next({ action: "restSitting" });
    expect(gnome.visibleParts("Back")).toEqual([]);
    gnome.next({ action: "walk" });
    expect(gnome.visibleParts("Back")).toEqual(["Back-tube-elder"]);
  });

  // Scenario: scene/gnome-appearance / Арбитр сел и снял тубус
  test("Судья без вещи за спиной сел: за спиной ничего не видно", () => {
    const gnome = showGnome(models, arbiter({ back: "off" }), { role: "judge" });
    gnome.next({ action: "restSitting" });
    expect(gnome.visibleParts("Back")).toEqual([]);
  });

  // Scenario: scene/gnome-appearance / Арбитр сел и снял тубус
  test("Арбитра переодели, пока он сидит: тубус не виден", () => {
    const gnome = showGnome(models, arbiter(), { role: "arbiter" });
    gnome.next({ action: "restSitting" });
    gnome.next({ appearance: arbiter({ boots: "fur" }) });
    expect(gnome.visibleParts("Back", "Boots")).toEqual(["Boots-fur"]);
  });
});
