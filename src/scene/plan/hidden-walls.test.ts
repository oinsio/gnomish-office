import { expect, test } from "vitest";
import { findHiddenWalls } from "./hidden-walls.ts";

const hall = { width: 20, depth: 12 };

// Scenario: scene/camera / Какие стены скрыты
test.each([
  ["ближняя", { x: 0, y: 15, z: 20 }, ["near"]],
  ["дальняя", { x: 0, y: 15, z: -20 }, ["far"]],
  ["правая", { x: 25, y: 15, z: 0 }, ["right"]],
  ["ближняя и правая", { x: 25, y: 15, z: 20 }, ["near", "right"]],
  ["левая", { x: -25, y: 15, z: 0 }, ["left"]],
  ["ни одна: камера над залом", { x: 0, y: 30, z: 0 }, []],
  ["ни одна: камера внутри зала", { x: 3, y: 2, z: 1 }, []],
  ["ни одна: камера ровно на линии стены", { x: 10, y: 15, z: 6 }, []],
])("Какие стены скрыты: %s", (_case, camera, hidden) => {
  expect(findHiddenWalls(camera, hall)).toEqual(hidden);
});
