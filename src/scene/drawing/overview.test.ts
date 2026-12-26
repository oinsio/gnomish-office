import { PerspectiveCamera, Vector3 } from "three";
import { expect, test } from "vitest";
import { lensAngle, overviewOf } from "../camera-view.ts";

const wallHeight = 4;

/** Где на экране углы зала. Кадр занимает от -1 до 1 по каждой оси. */
function cornersOnScreen(hall: { width: number; depth: number }, aspect: number) {
  const { position, target } = overviewOf(hall, aspect);
  const camera = new PerspectiveCamera(lensAngle, aspect, 0.1, 1000);
  camera.position.set(position.x, position.y, position.z);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  const sides = [-1, 1];
  return sides.flatMap((x) =>
    sides.flatMap((z) =>
      [0, wallHeight].map((y) =>
        new Vector3((x * hall.width) / 2, y, (z * hall.depth) / 2).project(camera),
      ),
    ),
  );
}

// Scenario: scene/camera / Первый вход в цех
test.each([
  [{ width: 28, depth: 16 }, 1.6],
  [{ width: 28, depth: 16 }, 0.5],
  [{ width: 28, depth: 40 }, 1.6],
  [{ width: 120, depth: 72 }, 1.6],
  [{ width: 120, depth: 72 }, 2.4],
])("Весь зал помещается в кадр и занимает большую его часть: %o, %d", (hall, aspect) => {
  const corners = cornersOnScreen(hall, aspect);
  const reach = Math.max(...corners.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));
  expect(reach).toBeLessThanOrEqual(1);
  expect(reach).toBeGreaterThan(0.85);
});
