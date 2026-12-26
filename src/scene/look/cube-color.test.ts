import { expect, test } from "vitest";
import { cubeColorOf } from "./cube-color.ts";

const colors = ["#ff7a2f", "#4fb3bf", "#f2c14e", "#d95d8b", "#8fc065", "#9d8df1"];

// Scenario: scene/task-cubes / Цвет по номеру задачи
test.each([
  ["170", 3],
  ["171", 4],
  ["174", 1],
  ["PROJ-7", 1],
])("Куб %s окрашен в цвет номер %i", (taskNumber, color) => {
  expect(colors.indexOf(cubeColorOf(taskNumber)) + 1).toBe(color);
});
