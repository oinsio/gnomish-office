import { expect, test } from "vitest";
import type { Piece, ShapedPiece } from "./model-description.ts";
import { createPartList } from "./part-list.ts";

const piece = (changes: Partial<Piece> = {}): Piece => ({
  name: "glove",
  node: "Hands",
  shape: () => 0,
  min: [0, 0, 0],
  max: [1, 1, 1],
  paintSpot: () => {},
  ...changes,
});

/** Один треугольник, который лежит на картинке в точке (10, 20) в масштабе 4. */
const triangle = (changes: Partial<Piece> = {}): ShapedPiece => ({
  piece: piece(changes),
  surface: {
    points: Float64Array.from([1, 0, 0, 2, 0, 0, 1, 1, 0]),
    triangles: Int32Array.from([0, 1, 2]),
  },
  normals: Float64Array.from([1, 0, 0, 1, 0, 0, 1, 0, 0]),
  charts: [
    {
      faces: [0],
      verts: [0, 1, 2],
      uv: [
        [0, 0],
        [1, 0],
        [0, 1],
      ],
      width: 1,
      height: 1,
      detail: 1,
      x: 10,
      y: 20,
      scale: 4,
    },
  ],
  sheetSize: 100,
});

const createList = () =>
  createPartList((name, node, [x], side) => [[`${name} ${node} ${x} ${side}`, 1]]);

test("кусок ложится в часть вместе с местом на картинке и костями", () => {
  const list = createList();
  list.add(triangle(), { node: "Hands", material: 2 });
  expect(list.list()).toEqual([
    {
      name: "Hands",
      material: 2,
      points: [1, 0, 0, 2, 0, 0, 1, 1, 0],
      normals: [1, 0, 0, 1, 0, 0, 1, 0, 0],
      uv: [0.1, 0.2, 0.14, 0.2, 0.1, 0.24],
      triangles: [0, 1, 2],
      bones: [
        [["glove Hands 1 undefined", 1]],
        [["glove Hands 2 undefined", 1]],
        [["glove Hands 1 undefined", 1]],
      ],
    },
  ]);
});

test("куски с одним именем складываются в одну часть", () => {
  const list = createList();
  list.add(triangle(), { node: "Hands" });
  list.add(triangle(), { node: "Hands" });
  expect(list.list().map(({ name, triangles }) => [name, triangles])).toEqual([
    ["Hands", [0, 1, 2, 3, 4, 5]],
  ]);
});

test("отражённая половина смотрит наружу и знает свою сторону", () => {
  const list = createList();
  list.add(triangle({ mirror: true }), { node: "Hands" });
  const [part] = list.list();
  expect(Array.from(part?.points ?? []).slice(9)).toEqual([-1, 0, 0, -2, 0, 0, -1, 1, 0]);
  expect(Array.from(part?.triangles ?? [])).toEqual([0, 1, 2, 3, 5, 4]);
  expect(part?.bones[0]).toEqual([["glove Hands 1 1", 1]]);
  expect(part?.bones[3]).toEqual([["glove Hands -1 -1", 1]]);
});

test("левая и правая половины становятся разными частями", () => {
  const list = createList();
  list.add(triangle({ mirror: true, sided: true }), { node: "Hands" });
  expect(list.list().map(({ name }) => name)).toEqual(["Hands-l", "Hands-r"]);
});

test("перенесённый кусок берёт новые вершины, а готовая часть заменяет прежнюю", () => {
  const list = createList();
  list.add(triangle(), { node: "Hands", points: [5, 5, 5, 6, 6, 6, 7, 7, 7] });
  list.add(triangle(), { node: "Head" });
  expect(Array.from(list.list()[0]?.points ?? [])).toEqual([5, 5, 5, 6, 6, 6, 7, 7, 7]);
  list.put(
    { name: "Hands", material: 1, points: [0, 0, 0], normals: [], uv: [], triangles: [] },
    (vertex) => [[`bone ${vertex}`, 1]],
  );
  expect(list.list().map(({ name }) => name)).toEqual(["Hands", "Head"]);
  expect(list.list()[0]?.bones).toEqual([[["bone 0", 1]]]);
});
