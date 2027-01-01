import { type BufferGeometry, type Group, Mesh, type MeshStandardMaterial } from "three";
import { beforeAll, describe, expect, test } from "vitest";
import {
  givePicture,
  openBuilt,
  openOwnBuilt,
  pictureOf,
  useFakeCanvas,
} from "../../../tests/fixtures/built-models.ts";
import { setNamed } from "../../../tests/fixtures/hall-gnome.ts";
import type { CoatPaint } from "../catalog/coat-paint.ts";
import { findPaintedKitten, paintKitten } from "./kitten-paint.ts";
import { createTailFan } from "./tail-fan.ts";

/** Приметы точки шерсти в том порядке, в котором они лежат на картинке модели. */
const marks = [
  "полоска",
  "белое",
  "отметина",
  "первое пятно",
  "второе пятно",
  "кожа",
  "чёрно-белое",
  "серое",
  "рыжее",
  "тёмное кёрла",
  "светлое кёрла",
  "тёплое",
];
const plainFur = marks.length;
/** У картинки шерсти столбец на каждую примету и один без примет. Верхний ряд в тени. */
const pelt = { width: plainFur + 1, height: 2 };
const shade = 98;
const light = 196;
const cell = pelt.width * 2;

let model: Group;

beforeAll(async () => {
  useFakeCanvas();
  model = (await openBuilt("kitten")).scene;
  givePicture(model, "Pelt", {
    map: pictureOf(pelt, (_x, y) => (y === 0 ? [shade, shade, shade] : [light, light, light])),
    emissiveMap: pictureOf({ width: cell * 4, height: cell * 3 }, (x, y) => {
      const mark = Math.floor(x / cell) + 4 * Math.floor(y / cell);
      const isHere = Math.floor((x % cell) / 2) === mark;
      return isHere ? [255, 255, 255] : [0, 0, 0];
    }),
  });
  givePicture(model, "Eye", { map: pictureOf({ width: 3, height: 3 }, () => [90, 90, 90]) });
});

const { painting } = setNamed("gnomes").passports.kitten;
if (!painting) throw new Error("В наборе gnomes котёнка не красят");

const paintOf = (paint: Partial<CoatPaint>): CoatPaint => ({
  fur: "#ee9a48",
  patches: [],
  white: 0,
  ...paint,
});
const kittenOf = (paint: Partial<CoatPaint>) => paintKitten(model, paintOf(paint), painting);

function partOf(kitten: Group, name: string): Mesh<BufferGeometry, MeshStandardMaterial> {
  const part = kitten.getObjectByName(name);
  if (!(part instanceof Mesh)) throw new Error(`У котёнка нет части ${name}`);
  return part;
}

/** Цвет точки шерсти с этой приметой: на свету или в тени. */
function colorAt(kitten: Group, mark: string | undefined, row = 1): number[] {
  const column = mark === undefined ? plainFur : marks.indexOf(mark);
  const { map } = partOf(kitten, "Kitten_Body").material;
  if (!map) throw new Error("У котёнка нет картинки шерсти");
  const { data } = map.image as { data: Uint8Array };
  const at = (row * pelt.width + column) * 4;
  return [...data.slice(at, at + 3)];
}

const distance = (one: number[], other: number[]) =>
  Math.hypot(...one.map((value, index) => value - (other[index] ?? 0)));

const fur = [0xee, 0x9a, 0x48];
const stripe = [0xc2, 0x59, 0x1a];

describe("Краска окраса", () => {
  // Scenario: scene/kitten-coats / Шерсть и полоски
  test("Шерсть и полоски", () => {
    const kitten = kittenOf({ stripes: "#c2591a" });
    expect(colorAt(kitten, undefined)).toEqual(fur);
    const onStripe = colorAt(kitten, "полоска");
    expect(distance(onStripe, stripe)).toBeLessThan(distance(onStripe, fur));
  });

  // Scenario: scene/kitten-coats / Шерсть и полоски
  test.each([
    ["первое пятно", { patches: ["#332f30", "#8d9099"] }, [0x33, 0x2f, 0x30]],
    ["второе пятно", { patches: ["#332f30", "#8d9099"] }, [0x8d, 0x90, 0x99]],
    ["отметина", { points: "#4a3028" }, [0x4a, 0x30, 0x28]],
    ["чёрно-белое", { pied: "#2a2425" }, [0x2a, 0x24, 0x25]],
    ["серое", { paleCalico: ["#736e70", "#dba271"] as [string, string] }, [0x73, 0x6e, 0x70]],
    ["рыжее", { paleCalico: ["#736e70", "#dba271"] as [string, string] }, [0xdb, 0xa2, 0x71]],
  ])("Примета «%s» окрашена своим цветом", (mark, paint, color) => {
    const kitten = kittenOf(paint);
    expect(colorAt(kitten, mark)).toEqual(color);
    expect(colorAt(kitten, undefined)).toEqual(fur);
  });

  // Scenario: scene/kitten-coats / Шерсть и полоски
  test("Котёнок одного окраса красится один раз, поэтому двое одинаковы", () => {
    const [coat] = setNamed("gnomes").passports.kitten.coats;
    if (!coat) throw new Error("Окрасов нет");
    const first = findPaintedKitten(model, coat, painting);
    expect(findPaintedKitten(model, coat, painting)).toBe(first);
    expect(first).not.toBe(model);
  });

  // Scenario: scene/kitten-coats / Шерсть и полоски
  test("Картинка шерсти подробнее примет уменьшается до их размера", async () => {
    const detailed = (await openOwnBuilt("kitten")).scene;
    givePicture(detailed, "Pelt", {
      map: pictureOf({ width: 8, height: 8 }, () => [light, light, light]),
      emissiveMap: pictureOf({ width: 16, height: 12 }, () => [0, 0, 0]),
    });
    givePicture(detailed, "Eye", { map: pictureOf({ width: 3, height: 3 }, () => [90, 90, 90]) });
    const { map } = partOf(paintKitten(detailed, paintOf({}), painting), "Kitten_Body").material;
    if (!map) throw new Error("У котёнка нет картинки шерсти");
    const { width, height, data } = map.image as {
      width: number;
      height: number;
      data: Uint8Array;
    };
    expect({ width, height }).toEqual({ width: 4, height: 4 });
    expect([...data.slice(0, 3)]).toEqual(fur);
  });

  // Scenario: scene/kitten-coats / Одноцветный котёнок
  test("Одноцветный котёнок", () => {
    const kitten = kittenOf({ fur: "#f7f1e6" });
    const painted = marks.filter((mark) => mark !== "кожа");
    const plain = colorAt(kitten, undefined);
    expect(painted.map((mark) => colorAt(kitten, mark))).toEqual(painted.map(() => plain));
  });

  // Scenario: scene/kitten-coats / Шерсть и полоски
  test("Голая кожа берёт цвет кожи, а не шерсти", () => {
    const own = kittenOf({});
    const darker = kittenOf({ skin: "#8a5a5c" });
    expect(colorAt(own, "кожа")).toEqual([light, light, light]);
    expect(colorAt(darker, "кожа")).toEqual([118, 123, 135]);
  });

  // Scenario: scene/kitten-coats / Тень остаётся тенью
  test("Тень остаётся тенью", () => {
    const kitten = kittenOf({ fur: "#f7f1e6" });
    const [inShade, onLight] = [colorAt(kitten, undefined, 0), colorAt(kitten, undefined)];
    expect(inShade.every((value, index) => value < (onLight[index] ?? 0))).toBe(true);
  });

  // Scenario: scene/kitten-coats / Цвет глаз
  // Scenario: scene/kitten-coats / Краска не назвала цвет глаз
  test.each([
    ["blue", { eyes: "blue" }, [2 / 3, 0]],
    ["copper", { eyes: "copper" }, [0, 1 / 3]],
    ["green, потому что он первый", {}, [0, 0]],
  ])("Цвет глаз %s", (_name, paint, place) => {
    const { map } = partOf(kittenOf(paint), "Kitten_Eyes").material;
    expect(map?.offset.toArray()).toEqual(place);
  });
});

describe("Белое в окрасе", () => {
  type Spot = (y: number, z: number) => boolean;
  const chest: Spot = (y, z) => y > 0.3 && y < 0.4 && z > 0.18;
  const belly: Spot = (y, z) => y > 0.43 && y < 0.58 && z > -0.02 && z < 0.08;
  const chin: Spot = (y, z) => y > 0.3 && y < 0.5 && z > 0.25;

  /** Дальше этого от середины начинаются бока и щёки. */
  const middleWidth = 0.06;

  /** Самый обычный цвет прядей шерсти в этом месте посередине котёнка. */
  function strandsAt(kitten: Group, isHere: Spot): number[] {
    const { position, color } = partOf(kitten, "Kitten_Fur").geometry.attributes;
    if (!position || !color) throw new Error("У прядей нет цвета");
    const places = Array.from({ length: position.count }, (_place, index) => index).filter(
      (index) =>
        Math.abs(position.getX(index)) < middleWidth &&
        isHere(position.getY(index), position.getZ(index)),
    );
    return [0, 1, 2].map((channel) => {
      const sorted = places.map((index) => color.getComponent(index, channel)).sort();
      return sorted[Math.floor(sorted.length / 2)] ?? 0;
    });
  }
  const tuxedo = "#34313b";
  const darkKitten = (white: number) => kittenOf({ fur: tuxedo, white });

  // Scenario: scene/kitten-coats / Сколько белого
  test.each([
    ["грудка", chest],
    ["живот", belly],
  ])("Сколько белого: при доле 0 %s цвета шерсти, при доле 1 белое", (_name, spot) => {
    const white = strandsAt(kittenOf({ fur: "#f7f1e6" }), spot);
    const dark = strandsAt(kittenOf({ fur: tuxedo }), spot);
    expect(strandsAt(darkKitten(0), spot)).toEqual(dark);
    expect(distance(strandsAt(darkKitten(1), spot), white)).toBeLessThan(
      distance(white, dark) / 20,
    );
  });

  // Scenario: scene/kitten-coats / Сколько белого
  test("Чуть больше нуля: белеет подбородок, а живот цвета шерсти", () => {
    const kitten = darkKitten(0.05);
    const dark = kittenOf({ fur: tuxedo });
    expect(strandsAt(kitten, chin)[0]).toBeGreaterThan((strandsAt(dark, chin)[0] ?? 0) * 2);
    expect(distance(strandsAt(kitten, belly), strandsAt(dark, belly))).toBeLessThan(0.01);
  });

  // Scenario: scene/kitten-coats / Белое идёт от грудки к животу
  test("Белое идёт от грудки к животу", () => {
    const kitten = darkKitten(0.5);
    const whole = kittenOf({ fur: "#f7f1e6" });
    const whiteness = (spot: Spot) =>
      (strandsAt(kitten, spot)[0] ?? 0) / (strandsAt(whole, spot)[0] ?? 1);
    expect(whiteness(chest)).toBeGreaterThanOrEqual(whiteness(belly));
  });
});

describe("Кёрл", () => {
  const { coats } = setNamed("gnomes").passports.kitten;
  const shown = (code: string) => {
    const coat = coats.find((known) => known.code === code);
    if (!coat?.paint) throw new Error(`В наборе нет окраса ${code}`);
    return paintKitten(model, coat.paint, painting);
  };
  const positions = (kitten: Group) => partOf(kitten, "Kitten_Head").geometry.attributes.position;

  /** Насколько кончик уха сдвинут вперёд. Кончик это самая высокая точка головы в файле. */
  function earTip(kitten: Group) {
    const own = positions(model);
    const now = positions(kitten);
    if (!own || !now) throw new Error("У головы нет точек");
    const heights = Array.from({ length: own.count }, (_height, index) => own.getY(index));
    const tip = heights.indexOf(Math.max(...heights));
    return { movedAhead: now.getZ(tip) - own.getZ(tip), raised: now.getY(tip) - own.getY(tip) };
  }

  // Scenario: scene/kitten-coats / Что видно у кёрла и у обычного котёнка
  test.each(coats.map(({ code }) => ({ code })))("Что видно у котёнка окраса $code", ({ code }) => {
    const kitten = shown(code);
    const isCurl = code === "curl";
    expect(partOf(kitten, "Kitten_Curl").visible).toBe(isCurl);
    expect(partOf(kitten, "Kitten_Tufts").visible).toBe(!isCurl);
  });

  // Scenario: scene/kitten-coats / Что видно у кёрла и у обычного котёнка
  test("Кончики ушей кёрла завёрнуты назад", () => {
    const { movedAhead, raised } = earTip(shown("curl"));
    expect(movedAhead).toBeLessThan(-0.05);
    expect(raised).toBeLessThan(0);
  });

  // Scenario: scene/kitten-coats / Кёрл рядом с обычным котёнком
  test.each([
    ["раньше обычного", ["curl", "siamese"]],
    ["позже обычного", ["siamese", "curl"]],
  ])("Кёрл появился %s: у обычного уши прямые", (_order, codes) => {
    const kittens = new Map(codes.map((code) => [code, shown(code)]));
    const siamese = kittens.get("siamese") as Group;
    expect(earTip(siamese)).toEqual({ movedAhead: 0, raised: 0 });
  });

  // Requirement: scene/kitten-coats / Кёрл
  test("Пушистый хвост раскрывается, только когда поднят", () => {
    const kitten = shown("curl");
    const fan = createTailFan(kitten, painting);
    const tail = partOf(kitten, "Kitten_Curl");
    const opened = () => tail.morphTargetInfluences?.[0];
    const [low] = painting.tailBones;
    const bone = kitten.getObjectByName(low);
    if (!bone) throw new Error("У котёнка нет хвоста");
    const turnTail = (angle: number) => {
      bone.rotation.set(angle, 0, 0);
      kitten.updateMatrixWorld(true);
      fan?.();
      return opened();
    };
    const seen = [0, 1, 2, 3, 4, 5].map(turnTail);
    expect(Math.min(...seen.map(Number))).toBe(0);
    expect(Math.max(...seen.map(Number))).toBe(1);
  });

  // Requirement: scene/kitten-coats / Кёрл
  test("У обычного котёнка раскрывать нечего", () => {
    expect(createTailFan(shown("ginger"), painting)).toBeUndefined();
  });
});
