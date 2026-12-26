import { PerspectiveCamera } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { type CameraView, isOverview, keepInside, lensAngle, overviewOf } from "../camera-view.ts";
import type { Hall } from "../plan/floor-plan.ts";

/** Наклон камеры от вертикали в радианах: не совсем сверху и не ниже пола. */
const tilt = { least: 0.15, most: 1.48 };
const nearest = 4;
const visibleFrom = 0.5;

type CameramanSettings = {
  canvas: HTMLCanvasElement;
  hall: Hall;
  /** Вид, с которого начать. Без него камера показывает обзор. */
  view: CameraView | undefined;
  /** Камера передвинулась, и кадр нужно нарисовать заново. */
  onMove: () => void;
  /** Человек закончил движение. В обзоре вида нет. */
  onChosen: (view: CameraView | undefined) => void;
};

function createControls(camera: PerspectiveCamera, canvas: HTMLCanvasElement): OrbitControls {
  const controls = new OrbitControls(camera, canvas);
  controls.minPolarAngle = tilt.least;
  controls.maxPolarAngle = tilt.most;
  controls.minDistance = nearest;
  // Цех сдвигается вдоль пола, поэтому камера всегда смотрит на пол, а не выше или ниже его.
  controls.screenSpacePanning = false;
  return controls;
}

const copyPoint = ({ x, y, z }: CameraView["position"]) => ({ x, y, z });

// Requirement: scene/camera / Осмотр цеха
// Requirement: scene/camera / Возврат к обзору
/** Камера, которую человек двигает мышью и касанием. */
export function createCameraman({ canvas, hall, view, onMove, onChosen }: CameramanSettings) {
  const camera = new PerspectiveCamera(lensAngle, 1, visibleFrom);
  const controls = createControls(camera, canvas);
  let shownHall = hall;
  let isInOverview = !view;

  function place({ position, target }: CameraView) {
    camera.position.copy(position);
    controls.target.copy(target);
  }

  /** Меняет вид сам, без человека. */
  function takeOverview() {
    isInOverview = true;
    place(overviewOf(shownHall, camera.aspect));
    controls.update();
  }

  /** Сколько метров до самой далёкой точки, в которую может отойти камера. */
  function measureReach(): number {
    const { x, y, z } = overviewOf(shownHall, camera.aspect).position;
    return Math.hypot(x, y, z);
  }

  controls.addEventListener("change", () => {
    place(keepInside({ position: camera.position, target: controls.target }, shownHall));
    camera.updateMatrixWorld();
    onMove();
  });
  controls.addEventListener("end", () => {
    const chosen = { position: copyPoint(camera.position), target: copyPoint(controls.target) };
    isInOverview = isOverview(chosen, shownHall, camera.aspect);
    onChosen(isInOverview ? undefined : chosen);
  });
  if (view) place(view);

  return {
    camera,
    measureReach,
    /** Новый размер окна. Камера в обзоре отходит так, чтобы зал снова поместился. */
    resize(width: number, height: number) {
      camera.aspect = width / height;
      controls.maxDistance = measureReach();
      if (isInOverview) takeOverview();
      else controls.update();
    },
    showOverview() {
      takeOverview();
      onChosen(undefined);
    },
    // Requirement: scene/camera / Вид после перестройки зала
    enterHall(next: Hall) {
      if (next.width === shownHall.width && next.depth === shownHall.depth) return;
      shownHall = next;
      controls.maxDistance = measureReach();
      takeOverview();
      onChosen(undefined);
    },
    stop: () => controls.dispose(),
  };
}
