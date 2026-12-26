import {
  ACESFilmicToneMapping,
  type Group,
  type PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { describeLook } from "../look/scene-look.ts";
import { type FloorPlan, WallSide } from "../plan/floor-plan.ts";
import { findHiddenWalls } from "../plan/hidden-walls.ts";
import type { LabelPoint, SceneOpening, WorkshopScene } from "../scene-access.ts";
import type { SceneOrder } from "../scene-order.ts";
import { createCameraman } from "./cameraman.ts";
import { drawHall, type HallDrawing } from "./hall-drawing.ts";
import { drawLandscape, removeLandscape, skyRadius } from "./landscape.ts";
import { createLights, removeLights } from "./lights.ts";
import { loadProps, type PropModels } from "./model-files.ts";

const exposure = 1.05;
/** Больше точек на экране глаз уже не различает, а рисовать их долго. */
const mostPixelRatio = 2;
/** Подпись висит над дальним краем участка и не закрывает верстаки. */
const labelHeight = 0.9;
/** До этого расстояния от середины зала деревьев нет, если пейзаж не растянут. */
const clearing = 60;

/** Холст на странице и всё, что на нём нарисовано. Кадр рисуется, только когда что-то изменилось. */
function createStage(place: HTMLElement) {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mostPixelRatio));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  // Предметы стоят на месте, поэтому тени считаются один раз после каждой перестройки.
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  place.append(renderer.domElement);

  let asked: number | undefined;

  /** Сколько бы раз ни попросили, следующий кадр будет один. */
  function askFrame(camera: PerspectiveCamera) {
    asked ??= requestAnimationFrame(() => {
      asked = undefined;
      renderer.render(scene, camera);
    });
  }

  function close() {
    if (asked !== undefined) cancelAnimationFrame(asked);
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  return { scene, renderer, askFrame, close };
}

type Drawn = { hall: HallDrawing; landscape: Group; lights: Group };

function drawAll(order: SceneOrder, models: PropModels): Drawn {
  const look = describeLook(order.theme, order.daytime);
  return {
    hall: drawHall(order, models, look.room),
    landscape: drawLandscape(look.outside),
    lights: createLights(order.plan, look),
  };
}

function removeAll({ hall, landscape, lights }: Drawn) {
  hall.remove();
  removeLandscape(landscape);
  removeLights(lights);
}

/** Где на экране подписи участков. */
function findLabelPoints({ stations }: FloorPlan, camera: PerspectiveCamera, place: HTMLElement) {
  return stations.map(({ area }): LabelPoint | undefined => {
    const { x, y, z } = new Vector3(area.x, labelHeight, area.z - area.depth / 2).project(camera);
    if (Math.abs(x) > 1 || Math.abs(y) > 1 || z > 1) return undefined;
    return { x: ((x + 1) / 2) * place.clientWidth, y: ((1 - y) / 2) * place.clientHeight };
  });
}

/** Рисует заказ и рисует его заново, когда он изменился. */
function createPicture({ place, order: first, events }: SceneOpening, models: PropModels) {
  const stage = createStage(place);
  let order = first;
  let drawn = drawAll(order, models);

  function putOnStage() {
    stage.scene.add(drawn.hall.group, drawn.landscape, drawn.lights);
    stage.renderer.shadowMap.needsUpdate = true;
  }
  putOnStage();

  function replace(next: SceneOrder) {
    order = next;
    removeAll(drawn);
    drawn = drawAll(order, models);
    putOnStage();
  }

  /** Растягивает пейзаж: большой зал не должен упереться в лес, а камера выйти за небо. */
  function stretchLandscape(camera: PerspectiveCamera, reach: number) {
    const stretch = Math.max(1, reach / clearing);
    drawn.landscape.scale.setScalar(stretch);
    camera.far = 2 * skyRadius * stretch;
    camera.updateProjectionMatrix();
  }

  /** Показывает цех с места камеры: скрывает стены, которые его заслоняют, и расставляет подписи. */
  function showFrom(camera: PerspectiveCamera) {
    const hidden = findHiddenWalls(camera.position, order.plan.hall);
    for (const side of Object.values(WallSide)) {
      drawn.hall.walls[side].visible = !hidden.includes(side);
    }
    events.placeLabels(findLabelPoints(order.plan, camera, place));
    stage.askFrame(camera);
  }

  const fill = (width: number, height: number) => stage.renderer.setSize(width, height);

  function close() {
    removeAll(drawn);
    stage.close();
  }
  return { canvas: stage.renderer.domElement, replace, stretchLandscape, showFrom, fill, close };
}

/** Открывает сцену. Пока модели не загрузились, на странице ничего не появляется. */
export async function openWorkshopScene(opening: SceneOpening): Promise<WorkshopScene> {
  const { place, order, view, events } = opening;
  const picture = createPicture(opening, await loadProps(order.passports));
  const { canvas } = picture;
  const { hall } = order.plan;
  const onMove = () => picture.showFrom(cameraman.camera);
  const cameraman = createCameraman({ canvas, hall, view, onMove, onChosen: events.keepView });

  function show() {
    picture.stretchLandscape(cameraman.camera, cameraman.measureReach());
    picture.showFrom(cameraman.camera);
  }

  function fillPlace() {
    const { clientWidth, clientHeight } = place;
    if (clientWidth === 0 || clientHeight === 0) return;
    picture.fill(clientWidth, clientHeight);
    cameraman.resize(clientWidth, clientHeight);
    show();
  }
  fillPlace();
  const sizes = new ResizeObserver(fillPlace);
  sizes.observe(place);

  let shown = order;
  function update(next: SceneOrder) {
    if (next === shown) return;
    shown = next;
    picture.replace(next);
    cameraman.enterHall(next.plan.hall);
    show();
  }

  function close() {
    sizes.disconnect();
    cameraman.stop();
    picture.close();
  }
  return { update, showOverview: cameraman.showOverview, close };
}
