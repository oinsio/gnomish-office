import { describe, expect, test } from "vitest";
import { dyeHair, studyHair } from "./hair-dye.ts";
import type { Pixels } from "./paint/pixels.ts";

type Point = [red: number, green: number, blue: number];

/** Картинка в один столбец. Верхняя половина точек это волосы, нижняя белая борода. */
const columnOf = (...points: Point[]): Pixels => ({
  width: 1,
  height: points.length,
  data: new Uint8ClampedArray(points.flatMap((point) => [...point, 255])),
});

const pointAt = ({ data }: Pixels, index: number) => [...data.slice(index * 4, index * 4 + 3)];
const sum = (point: number[]) => point.reduce((total, value) => total + value);

/** Синие волосы от тени к свету и точки бороды под ними. */
const shades: Point[] = [
  [5, 10, 40],
  [10, 40, 120],
  [30, 90, 200],
  [90, 160, 250],
];
const beard: Point[] = [
  [150, 155, 165],
  [180, 185, 195],
  [200, 205, 215],
  [230, 235, 245],
];
const bluePicture = columnOf(...shades, ...beard);

describe("Краска волос", () => {
  // Scenario: scene/gnome-appearance / Краска сохраняет светотень
  test("Краска сохраняет светотень: обе точки красные, тёмная темнее", () => {
    const dyed = dyeHair(studyHair(bluePicture), "#d0321f");
    const [dark, light] = [pointAt(dyed, 0), pointAt(dyed, 3)] as [number[], number[]];
    for (const [red = 0, green = 0, blue = 0] of [dark, light]) {
      expect(red).toBeGreaterThan(green * 1.5);
      expect(red).toBeGreaterThan(blue * 1.5);
    }
    expect(sum(dark)).toBeLessThan(sum(light));
  });

  // Scenario: scene/gnome-appearance / Краска сохраняет светотень
  test.each(["#000000", "#ffffff", "#d0321f"])(
    "Краска %s: чем светлее была точка, тем светлее она и осталась",
    (color) => {
      const dyed = dyeHair(studyHair(bluePicture), color);
      const lights = shades.map((_shade, index) => sum(pointAt(dyed, index)));
      expect(lights).toEqual(lights.toSorted((one, other) => one - other));
    },
  );

  // Scenario: scene/gnome-appearance / Краска сохраняет светотень
  test("Точка обычной яркости почти такого цвета, как сама краска", () => {
    const dyed = dyeHair(studyHair(bluePicture), "#c86432");
    expect(pointAt(dyed, 2)).toEqual([184, 92, 46]);
  });

  // Scenario: scene/gnome-appearance / Краска сохраняет светотень
  test("Точки картинки лежат вперемешку: у каждой тот же цвет, что и по порядку", () => {
    const order = [2, 0, 3, 1];
    const mixed = columnOf(...order.map((index) => shades[index] as Point), ...beard);
    const [inOrder, dyed] = [bluePicture, mixed].map((picture) =>
      dyeHair(studyHair(picture), "#c86432"),
    ) as [Pixels, Pixels];
    expect(order.map((_from, index) => pointAt(dyed, index))).toEqual(
      order.map((index) => pointAt(inOrder, index)),
    );
  });

  // Scenario: scene/gnome-appearance / Краска сохраняет светотень
  test("Светлее всего самая светлая точка, темнее всего самая тёмная", () => {
    const dyed = dyeHair(studyHair(bluePicture), "#c86432");
    // Тень: 200² / 255 * 0,4 = 62,7. Свет: 200 + 55 * 0,24 = 213,2.
    expect(pointAt(dyed, 0)).toEqual([63, 16, 4]);
    expect(pointAt(dyed, 3)).toEqual([213, 137, 99]);
  });

  // Scenario: scene/gnome-appearance / Краска сохраняет светотень
  test("Все волосы одного цвета: краска ложится ровно", () => {
    const grey: Point = [90, 90, 90];
    const dyed = dyeHair(studyHair(columnOf(grey, grey, grey, grey)), "#c86432");
    expect(pointAt(dyed, 0)).toEqual([184, 92, 46]);
  });

  // Scenario: scene/gnome-appearance / Борода остаётся белой
  test("Борода остаётся белой", () => {
    const dyed = dyeHair(studyHair(bluePicture), "#2c9c74");
    expect(beard.map((_point, index) => pointAt(dyed, index + 4))).toEqual(beard);
  });

  // Scenario: scene/gnome-appearance / Борода остаётся белой
  test("Все точки верхней половины перекрашены", () => {
    const dyed = dyeHair(studyHair(bluePicture), "#2c9c74");
    const kept = shades.filter((shade, index) => `${shade}` === `${pointAt(dyed, index)}`);
    expect(kept).toEqual([]);
  });

  // Scenario: scene/gnome-appearance / Гном без краски
  test("Краска не портит исходную картинку", () => {
    const studied = studyHair(bluePicture);
    dyeHair(studied, "#2c9c74");
    dyeHair(studied, "#d0321f");
    expect(shades.map((_shade, index) => pointAt(bluePicture, index))).toEqual(shades);
  });

  // Requirement: scene/gnome-appearance / Цвет волос
  test("Прежний цвет волос это среднее по волосам без бороды", () => {
    expect(studyHair(bluePicture).was).toEqual([33.75, 75, 152.5]);
  });
});
