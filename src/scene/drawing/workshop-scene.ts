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
import type { Staging } from "../workshop-staging.ts";
import { createCameraman } from "./cameraman.ts";
import { createCrewDrawing } from "./crew-drawing.ts";
import { drawHall, type HallDrawing } from "./hall-drawing.ts";
import { drawLandscape, removeLandscape, skyRadius } from "./landscape.ts";
import { createLights, removeLights } from "./lights.ts";
import { loadModels, type SceneModels } from "./model-files.ts";

const exposure = 1.05;
/** Больше точек на экране глаз уже не различает, а рисовать их долго. */
const mostPixelRatio = 2;
/** Подпись висит над дальним краем участка и не закрывает верстаки. */
const labelHeight = 0.9;
/** До этого расстояния от середины зала деревьев нет, если пейзаж не растянут. */
const clearing = 60;

/** После долгого перерыва гномы не должны пробежать всё пропущенное за один кадр. */
const longestFrameSeconds = 0.25;
const msInSecond = 1000;
const visibilityChange = "visibilitychange" satisfies keyof DocumentEventMap;

/** Холст на странице и всё, что на нём нарисовано. Кадр рисуется, только когда об этом просят. */
function createStage(place: HTMLElement) {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mostPixelRatio));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  // Пока в цехе нет гномов, всё стоит на месте, и тени считаются один раз после перестройки.
  renderer.shadowMap.autoUpdate = false;
  const scene = new Scene();
  place.append(renderer.domElement);

  let asked: number | undefined;

  /** Сколько бы раз ни попросили, следующий кадр будет один. Перед ним вызывается `prepare`. */
  function askFrame(camera: PerspectiveCamera, prepare: (atMs: number) => void) {
    asked ??= requestAnimationFrame((atMs) => {
      asked = undefined;
      prepare(atMs);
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

type Stage = ReturnType<typeof createStage>;
type Drawn = { hall: HallDrawing; landscape: Group; lights: Group };

function drawAll(order: SceneOrder, models: SceneModels["props"]): Drawn {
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

/** Просит кадры. Пока в цехе есть гномы, кадры идут один за другим. Без них хватает одного. */
function playFrames(stage: Stage, crew: ReturnType<typeof createCrewDrawing>) {
  let lastFrameMs: number | undefined;

  function askFrame(camera: PerspectiveCamera) {
    stage.askFrame(camera, (atMs) => {
      const passed = (atMs - (lastFrameMs ?? atMs)) / msInSecond;
      lastFrameMs = crew.isAlive() ? atMs : undefined;
      if (!crew.isAlive()) return;
      crew.advance(Math.min(passed, longestFrameSeconds));
      crew.faceCamera(camera);
      stage.renderer.shadowMap.needsUpdate = true;
      askFrame(camera);
    });
  }
  return askFrame;
}

/** Рисует заказ и рисует его заново, когда он изменился. */
function createPicture(opening: SceneOpening, models: SceneModels) {
  const { place, events } = opening;
  const stage = createStage(place);
  let { order } = opening;
  let drawn = drawAll(order, models.props);
  const crew = createCrewDrawing(models, order.passports, opening.chance);
  stage.scene.add(crew.group);
  const askFrame = playFrames(stage, crew);

  function putOnStage() {
    stage.scene.add(drawn.hall.group, drawn.landscape, drawn.lights);
    stage.renderer.shadowMap.needsUpdate = true;
  }
  putOnStage();

  function replace(next: SceneOrder) {
    order = next;
    removeAll(drawn);
    drawn = drawAll(order, models.props);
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
    crew.faceCamera(camera);
    askFrame(camera);
  }

  function showCrew(staging: Staging | null) {
    crew.show(staging, order.plan);
    stage.renderer.shadowMap.needsUpdate = true;
  }

  const fill = (width: number, height: number) => stage.renderer.setSize(width, height);

  function close() {
    removeAll(drawn);
    crew.remove();
    stage.close();
  }
  return {
    canvas: stage.renderer.domElement,
    replace,
    showCrew,
    placeCrew: crew.placeAtOnce,
    stretchLandscape,
    showFrom,
    fill,
    close,
  };
}

/** Открывает сцену. Пока модели не загрузились, на странице ничего не появляется. */
export async function openWorkshopScene(opening: SceneOpening): Promise<WorkshopScene> {
  const { place, order, staging, view, events } = opening;
  const picture = createPicture(opening, await loadModels(order.passports));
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
  picture.showCrew(staging);
  fillPlace();
  const sizes = new ResizeObserver(fillPlace);
  sizes.observe(place);

  let shown = { order, staging };
  function update(next: SceneOrder, nextStaging: Staging | null) {
    const before = shown;
    shown = { order: next, staging: nextStaging };
    if (next !== before.order) picture.replace(next);
    // Новая расстановка нужна и новому залу, потому что места в нём другие.
    if (nextStaging !== before.staging || next.plan !== before.order.plan) {
      picture.showCrew(nextStaging);
    }
    cameraman.enterHall(next.plan.hall);
    show();
  }

  // Requirement: scene/walking / Сцена догоняет данные
  /** Пока страница скрыта, кадров нет, и гномы отстают. Когда её открыли, они сразу на местах. */
  function catchUp() {
    if (document.hidden) return;
    picture.placeCrew();
    show();
  }
  document.addEventListener(visibilityChange, catchUp);

  function close() {
    document.removeEventListener(visibilityChange, catchUp);
    sizes.disconnect();
    cameraman.stop();
    picture.close();
  }
  return { update, showOverview: cameraman.showOverview, close };
}
