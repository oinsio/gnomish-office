import { expect, test } from "vitest";
import { Coverage, spreadEdges } from "./spread-edges.ts";

const { empty, own, spread } = Coverage;

/** Картинка три на три точки. Закрашены первая и третья точки верхнего ряда. */
function createPicture() {
  const mask = Uint8Array.from([own, empty, own, empty, empty, empty, empty, empty, empty]);
  const map = new Uint8Array(27);
  map.set([10, 20, 30], 0);
  map.set([30, 40, 50], 6);
  return { mask, map };
}

const pointOf = (map: Uint8Array, at: number) => [...map.subarray(at * 3, at * 3 + 3)];

test("краска заходит за край на одну точку, а между двумя лоскутами она средняя", () => {
  const { mask, map } = createPicture();
  spreadEdges(mask, 3, [map], 1);
  expect([...mask]).toEqual([own, spread, own, spread, empty, spread, empty, empty, empty]);
  expect(pointOf(map, 1)).toEqual([20, 30, 40]);
  expect(pointOf(map, 3)).toEqual([10, 20, 30]);
  expect(pointOf(map, 5)).toEqual([30, 40, 50]);
  expect(pointOf(map, 0)).toEqual([10, 20, 30]);
});

test("каждый следующий проход идёт дальше и останавливается, когда закрашено всё", () => {
  const { mask, map } = createPicture();
  spreadEdges(mask, 3, [map], 50);
  expect([...mask]).not.toContain(empty);
  expect(pointOf(map, 4)).toEqual([20, 30, 40]);
});
