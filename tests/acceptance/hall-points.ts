import { expect, type Page } from "@playwright/test";
import { PerspectiveCamera, Vector3 } from "three";
import { lensAngle, overviewOf } from "../../src/scene/camera-view.ts";
import { pointOfCube } from "../../src/scene/movement/hall-spots.ts";
import { PlaceKind } from "../../src/scene/movement/staging.ts";
import type { FloorPlan } from "../../src/scene/plan/floor-plan.ts";
import { planFor } from "../fixtures/situations.ts";
import type { Application } from "./application.ts";
import type { ScreenPoint } from "./mouse-drag.ts";
import type { PipelineFacts } from "./pipeline-facts.ts";

/**
 * Гном у верстака закрывает почти весь куб, и человеку виден только дальний край верхней грани. Это
 * его высота и расстояние от середины куба.
 */
const seenPart = { height: 1.3, behindMiddle: 0.15 };
const nearest = 0.5;

type Frame = { x: number; y: number; width: number; height: number };

/** Точка экрана, в которой человек видит эту точку зала, пока камера показывает обзор. */
function projectToScreen(point: Vector3, { hall }: FloorPlan, frame: Frame): ScreenPoint {
  const aspect = frame.width / frame.height;
  const { position, target } = overviewOf(hall, aspect);
  const camera = new PerspectiveCamera(lensAngle, aspect, nearest);
  camera.position.copy(position);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  const seen = point.project(camera);
  return {
    x: frame.x + ((seen.x + 1) / 2) * frame.width,
    y: frame.y + ((1 - seen.y) / 2) * frame.height,
  };
}

/**
 * Где на экране стоят кубы и лежат подписи открытого цеха. Страница этого не говорит, поэтому место считается по
 * тому же плану и тому же обзору, которыми пользуется сцена.
 */
export function createHallPoints(page: Page, application: Application, pipelines: PipelineFacts) {
  async function frameOfScene(): Promise<Frame> {
    const frame = await page.locator("canvas").boundingBox();
    if (!frame) throw new Error("Сцены на странице нет");
    return frame;
  }

  async function openedPlan() {
    const project = new URL(page.url()).searchParams.get("project") ?? "";
    const { pipeline, workLimit } = await pipelines.known(project);
    return { project, pipeline, plan: planFor(pipeline, workLimit) };
  }

  /** Угол пола у края зала. Там нет ни участков, ни гномов. */
  async function findFloor(): Promise<ScreenPoint> {
    const { plan } = await openedPlan();
    const { width, depth } = plan.hall;
    const corner = new Vector3(1 - width / 2, 0, depth / 2 - 1);
    return projectToScreen(corner, plan, await frameOfScene());
  }

  /** Задача должна быть на своём участке одна: тогда её куб стоит на первом верстаке. */
  async function find(taskNumber: string): Promise<ScreenPoint> {
    const { project, pipeline, plan } = await openedPlan();
    const { details } = await application.readFound();
    const findTask = () =>
      details()
        ?.factories.find(({ factory }) => factory.project === project)
        ?.tasksInProgress?.find((known) => known.taskNumber === taskNumber);
    await expect.poll(findTask).toBeDefined();
    const stage = findTask()?.stage;
    const stationIndex = pipeline.stages.findIndex(({ name }) => name === stage);
    const { x, z } = pointOfCube({ kind: PlaceKind.bench, stationIndex, index: 0 }, plan);
    const seen = new Vector3(x, seenPart.height, z - seenPart.behindMiddle);
    return projectToScreen(seen, plan, await frameOfScene());
  }

  /** Середина подписи, которая лежит на полу участка. */
  async function findLabel(stage: string): Promise<ScreenPoint> {
    const { plan } = await openedPlan();
    const label = plan.stations.find(({ name }) => name === stage)?.label;
    if (!label) throw new Error(`Участка ${stage} в цехе нет`);
    return projectToScreen(new Vector3(label.x, 0, label.z), plan, await frameOfScene());
  }

  return { find, findFloor, findLabel };
}

export type HallPoints = ReturnType<typeof createHallPoints>;
