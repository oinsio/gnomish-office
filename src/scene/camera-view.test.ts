import { expect, test } from "vitest";
import {
  applySavedView,
  cameraViewSchema,
  isOverview,
  keepInside,
  overviewOf,
} from "./camera-view.ts";

const hall = { width: 28, depth: 16 };
const view = { position: { x: 3, y: 9, z: 12 }, target: { x: 1, y: 0, z: 2 } };

// Scenario: scene/camera / Зал стал больше
// Scenario: scene/camera / Новый коммит не изменил зал
test.each([
  ["прежний зал", hall, view],
  ["зал шире", { width: 32, depth: 16 }, undefined],
  ["зал глубже", { width: 28, depth: 20 }, undefined],
  ["зал меньше", { width: 24, depth: 16 }, undefined],
])("Сохранённый вид подходит только к залу тех же размеров: %s", (_case, now, expected) => {
  expect(applySavedView({ ...view, hall }, now)).toEqual(expected);
});

test("Вид не сохранён: применять нечего", () => {
  expect(applySavedView(undefined, hall)).toBeUndefined();
});

// Scenario: scene/camera / Сохранённый вид испорчен
test.each([
  ["нет одного из чисел", { ...view, position: { x: 1, y: 2 }, hall }],
  ["число записано словом", { ...view, target: { x: "один", y: 0, z: 0 }, hall }],
  ["камера под полом", { ...view, position: { x: 1, y: -2, z: 3 }, hall }],
  ["камера на полу", { ...view, position: { x: 1, y: 0, z: 3 }, hall }],
  ["нет размеров зала", view],
])("Сохранённый вид испорчен: %s", (_case, saved) => {
  expect(cameraViewSchema.safeParse(saved).success).toBe(false);
});

test("Верный сохранённый вид читается", () => {
  expect(cameraViewSchema.parse({ ...view, hall })).toEqual({ ...view, hall });
});

// Scenario: scene/camera / Цех сдвигают до упора
test.each([
  ["внутри", { x: 5, z: -3 }, { x: 5, z: -3 }],
  ["правее стены", { x: 30, z: 0 }, { x: 14, z: 0 }],
  ["левее и дальше стен", { x: -30, z: -9 }, { x: -14, z: -8 }],
])("Камера смотрит на точку внутри стен: %s", (_case, target, kept) => {
  const moved = {
    target: { ...target, y: 0 },
    position: { x: target.x, y: 10, z: target.z + 20 },
  };
  expect(keepInside(moved, hall)).toEqual({
    target: { ...kept, y: 0 },
    // Камера сдвигается вместе с точкой, поэтому угол и расстояние прежние.
    position: { x: kept.x, y: 10, z: kept.z + 20 },
  });
});

test("Обзор узнаётся по положению камеры", () => {
  const overview = overviewOf(hall, 1.6);
  const { x, y, z } = overview.position;
  expect(isOverview(overview, hall, 1.6)).toBe(true);
  expect(isOverview({ ...overview, position: { x, y, z: z - 1 } }, hall, 1.6)).toBe(false);
  expect(isOverview({ ...overview, target: { x: 1, y: 0, z: 0 } }, hall, 1.6)).toBe(false);
});
