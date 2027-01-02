import { BoxGeometry, Group, Mesh, SkinnedMesh } from "three";
import { expect, test } from "vitest";
import { enclose } from "./body-sphere.ts";

/** Часть в форме куба с таким ребром, середина которой сдвинута вверх. */
const cubeAt = (height: number, side: number) =>
  new SkinnedMesh(new BoxGeometry(side, side, side).translate(0, height, 0));

// Requirement: scene/gnome-appearance / Гном одет по облику
test("У всех частей персонажа один шар, и он в полтора раза просторнее самого персонажа", () => {
  const [low, high] = [cubeAt(0, 2), cubeAt(4, 2)];
  enclose(new Group().add(low, new Mesh(new BoxGeometry(50, 50, 50)), high));
  // Вместе кубы занимают 2 на 6 на 2, поэтому до угла от середины корень из 11.
  expect(low.boundingSphere?.center.toArray()).toEqual([0, 2, 0]);
  expect(low.boundingSphere?.radius).toBeCloseTo(1.5 * Math.sqrt(11));
  expect(high.boundingSphere).toEqual(low.boundingSphere);
});
