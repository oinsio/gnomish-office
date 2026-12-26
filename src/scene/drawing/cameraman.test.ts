// @vitest-environment jsdom
import { expect, test } from "vitest";
import { createCameraman } from "./cameraman.ts";

const hall = { width: 28, depth: 16 };

/** Цех в обзоре. Колесо мыши крутится над холстом, как у человека. */
function showOverview() {
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const cameraman = createCameraman({
    canvas,
    hall,
    view: undefined,
    onMove: () => {},
    onChosen: () => {},
  });
  cameraman.resize(1600, 1000);
  return {
    camera: cameraman.camera,
    turnWheel(deltaY: number, times: number) {
      for (const _ of Array(times)) canvas.dispatchEvent(new WheelEvent("wheel", { deltaY }));
    },
  };
}

// Scenario: scene/camera / Камеру отдаляют до упора
test("Камера уже в обзоре, человек отдаляет ещё: вид не меняется", () => {
  const { camera, turnWheel } = showOverview();
  const { x, y, z } = camera.position;
  turnWheel(500, 20);
  expect(camera.position.x).toBeCloseTo(x);
  expect(camera.position.y).toBeCloseTo(y);
  expect(camera.position.z).toBeCloseTo(z);
});

// Scenario: scene/camera / Камеру опускают до упора
test("Человек приближает до упора: камера в четырёх метрах от точки и над полом", () => {
  const { camera, turnWheel } = showOverview();
  turnWheel(-500, 200);
  expect(camera.position.length()).toBeCloseTo(4);
  expect(camera.position.y).toBeGreaterThan(0);
});
