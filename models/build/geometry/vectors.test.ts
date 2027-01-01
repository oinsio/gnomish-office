import { expect, test } from "vitest";
import { curve, directionAlong } from "./curve.ts";
import { createSpread } from "./noise.ts";
import { acrossAxis, cornersAt, perpendicularTo } from "./vectors.ts";

test("точки треугольника идут в порядке его вершин", () => {
  const points = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  expect(cornersAt(points, [3, 0, 2])).toEqual([
    [10, 11, 12],
    [1, 2, 3],
    [7, 8, 9],
  ]);
});

test("перпендикуляр к треугольнику длиной в его удвоенную площадь", () => {
  const triangle = cornersAt([1, 1, 5, 3, 1, 5, 1, 4, 5], [0, 1, 2]);
  expect(perpendicularTo(triangle)).toEqual([0, 0, 6]);
});

test("от направления остаётся только то, что идёт поперёк оси", () => {
  expect(acrossAxis([5, 0, 3], [1, 0, 0])).toEqual([0, 0, 1]);
});

const corner = curve([
  [0, 0, 0],
  [2, 0, 0],
  [2, 2, 0],
]);
test.each([
  ["в начале", 0, [1, 0, 0]],
  ["посередине", 0.5, [Math.SQRT1_2, Math.SQRT1_2, 0]],
  ["в конце", 1, [0, 1, 0]],
])("направление линии с одним поворотом: %s", (_case, share, [x = 0, y = 0, z = 0]) => {
  expect(directionAlong(corner, share, 0.001)).toEqual([
    expect.closeTo(x, 2),
    expect.closeTo(y, 2),
    expect.closeTo(z, 2),
  ]);
});

test("случайное число лежит между двумя названными", () => {
  expect(createSpread(() => 0)(-2, 6)).toBe(-2);
  expect(createSpread(() => 0.25)(-2, 6)).toBe(0);
});
