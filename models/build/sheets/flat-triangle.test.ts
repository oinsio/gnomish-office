import { expect, test } from "vitest";
import { flattenTriangle } from "./flat-triangle.ts";

const shape = {
  surface: {
    points: Float64Array.from([0, 4, 4, 0, 0, 0, 4, 0, 8]),
    triangles: Int32Array.from([0, 0, 0, 1, 2, 0]),
  },
  normals: Float64Array.from([0, 0, 1, 1, 0, 0, 0, 1, 0]),
  charts: [],
};
const secondFace = 1;

test("точка картинки переходит в точку поверхности по долям вершин", () => {
  const places = new Map<number, [number, number]>([
    [1, [10, 20]],
    [2, [14, 20]],
    [0, [10, 24]],
  ]);
  const triangle = flattenTriangle(shape, places, secondFace);
  const shares = triangle?.sharesAt(10.5, 20.5) ?? [0, 0, 0];
  expect(shares).toEqual([0.5, 0.25, 0.25]);
  expect(triangle?.pointAt(shares)).toEqual([1, 1, 3]);
  expect(triangle?.normalAt(shares)).toEqual([0.5, 0.25, 0.25]);
});

test("треугольник, который на картинке сжался в линию, пропускаем", () => {
  const places = new Map<number, [number, number]>([
    [1, [10, 20]],
    [2, [14, 20]],
    [0, [18, 20]],
  ]);
  expect(flattenTriangle(shape, places, secondFace)).toBeUndefined();
});
