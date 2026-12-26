// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { type CameraView, overviewOf } from "../camera-view.ts";
import { createCameraman } from "./cameraman.ts";

const hall = { width: 28, depth: 16 };

/** Цех, который показывает этот вид, а без него обзор. Колесо мыши крутится над холстом, как у человека. */
function showHall(view?: CameraView) {
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  const onChosen = vi.fn();
  const cameraman = createCameraman({ canvas, hall, view, onMove: () => {}, onChosen });
  cameraman.resize(1600, 1000);
  return {
    ...cameraman,
    onChosen,
    turnWheel(deltaY: number, times: number) {
      for (const _ of Array(times)) canvas.dispatchEvent(new WheelEvent("wheel", { deltaY }));
    },
  };
}

// Scenario: scene/camera / Камеру отдаляют до упора
test("Камера уже в обзоре, человек отдаляет ещё: вид не меняется", () => {
  const { camera, turnWheel } = showHall();
  const { x, y, z } = camera.position;
  turnWheel(500, 20);
  expect(camera.position.x).toBeCloseTo(x);
  expect(camera.position.y).toBeCloseTo(y);
  expect(camera.position.z).toBeCloseTo(z);
});

// Scenario: scene/camera / Камеру опускают до упора
test("Человек приближает до упора: камера в четырёх метрах от точки и над полом", () => {
  const { camera, turnWheel } = showHall();
  turnWheel(-500, 200);
  expect(camera.position.length()).toBeCloseTo(4);
  expect(camera.position.y).toBeGreaterThan(0);
});

const view = { position: { x: 3, y: 9, z: 12 }, target: { x: 1, y: 0, z: 2 } };

function expectAt(actual: CameraView["position"], { x, y, z }: CameraView["position"]) {
  expect(actual.x).toBeCloseTo(x);
  expect(actual.y).toBeCloseTo(y);
  expect(actual.z).toBeCloseTo(z);
}

// Scenario: scene/camera / Вид после выхода и входа
test("Камера начинает с сохранённого вида, и новый размер окна его не меняет", () => {
  const { camera, resize } = showHall(view);
  expectAt(camera.position, view.position);
  resize(800, 1000);
  expectAt(camera.position, view.position);
});

// Scenario: scene/camera / Новый коммит не изменил зал
test("Пришёл зал тех же размеров: вид прежний", () => {
  const { camera, enterHall, onChosen } = showHall(view);
  enterHall({ ...hall });
  expectAt(camera.position, view.position);
  expect(onChosen).not.toHaveBeenCalled();
});

// Scenario: scene/camera / Зал стал больше
test.each([
  { width: 32, depth: 16 },
  { width: 28, depth: 20 },
])("Зал стал больше: камера показывает его обзор, а прежнего вида больше нет, %o", (next) => {
  const { camera, enterHall, onChosen } = showHall(view);
  enterHall(next);
  expectAt(camera.position, overviewOf(next, 1.6).position);
  expect(onChosen.mock.calls).toEqual([[undefined]]);
});

test("Человек приблизил цех и вернул обзор", () => {
  const { camera, showOverview, turnWheel, onChosen } = showHall();
  turnWheel(-500, 1);
  const chosen = onChosen.mock.lastCall?.[0];
  expectAt(chosen.position, camera.position);
  expectAt(chosen.target, { x: 0, y: 0, z: 0 });
  showOverview();
  expectAt(camera.position, overviewOf(hall, 1.6).position);
  expect(onChosen).toHaveBeenLastCalledWith(undefined);
});
