// @vitest-environment jsdom
import { Box3, Object3D, PerspectiveCamera, Vector3 } from "three";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { pipelineOf, planFor } from "../../../tests/fixtures/situations.ts";
import { drawStationLabels } from "./station-label.ts";

let written: string[];
let circles: number;
/** Ширина одной буквы в точках картинки. */
const letterWidth = 40;

beforeEach(() => {
  written = [];
  circles = 0;
  // В тесте нет холста, поэтому перо только запоминает, что писали.
  const pen = {
    fillRect: () => undefined,
    beginPath: () => undefined,
    fill: () => undefined,
    arc: () => {
      circles += 1;
    },
    fillText: (text: string) => written.push(text),
    measureText: (text: string) => ({ width: text.length * letterWidth }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
});
afterEach(() => vi.restoreAllMocks());

const { stations } = planFor(pipelineOf(["specify", "implement"]), 1);
const colors = { ink: "#33211a", paper: "#fff1cf" };
const labelsOf = (...names: string[]) =>
  names.map((name, index) => ({ number: `${index + 1}.`, name }));
const draw = () =>
  drawStationLabels(stations, labelsOf("specify", "implement"), { style: "painted", colors }, 0.05);

function plateOf(drawing: ReturnType<typeof draw>, name: string): Object3D {
  const plate = drawing.plates.get(name);
  if (!plate) throw new Error(`Подписи участка ${name} нет`);
  return plate;
}

/** Точка подписи в зале. Без поворота её низ смотрит на ближнюю стену. */
function inHall(plate: Object3D, x: number, z: number): Vector3 {
  plate.updateWorldMatrix(true, true);
  return plate.localToWorld(new Vector3(x, 0, z));
}

/** Человек смотрит на середину зала из этой точки. */
function lookFrom(x: number, y: number, z: number): PerspectiveCamera {
  const camera = new PerspectiveCamera();
  camera.position.set(x, y, z);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

/** Куда смотрит низ подписи: 1 к ближней стене, -1 к дальней. */
const bottomSide = (plate: Object3D) => Math.sign(inHall(plate, 0, 0.1).z - inHall(plate, 0, 0).z);

// Scenario: scene/workshop-hall / Подпись повёрнута к человеку
test.each([
  ["ближней", 20, 1],
  ["дальней", -20, -1],
])("Человек смотрит с %s стороны", (_side, z, towards) => {
  const drawing = draw();
  drawing.faceCamera(lookFrom(3, 10, z));
  const plate = plateOf(drawing, "implement");
  expect(bottomSide(plate)).toBe(towards);
  expect(Math.sign(inHall(plate, 0.1, 0).x - inHall(plate, 0, 0).x)).toBe(towards);
});

// Scenario: scene/workshop-hall / Подпись повёрнута к человеку
test.each([
  ["ровно сбоку: подпись лежит как лежала", 20, 10, -1],
  ["прямо сверху: низ подписи у ближней стены", 0, 20, 1],
])("Человек перешёл с дальней стороны и смотрит %s", (_case, x, y, towards) => {
  const drawing = draw();
  drawing.faceCamera(lookFrom(3, 10, -20));
  drawing.faceCamera(lookFrom(x, y, 0));
  expect(bottomSide(plateOf(drawing, "implement"))).toBe(towards);
});

// Scenario: scene/workshop-hall / Подписи с номерами
test.each([
  ["короткое название краской", "painted", "a", 2.6],
  ["название из 60 знаков краской", "painted", "a".repeat(60), 7.41],
  ["короткое название на табличке", "plate", "a", 1.9],
  ["название из 60 знаков на табличке", "plate", "a".repeat(60), 7.41],
] as const)("Подпись не шире участка: %s", (_case, style, name, widest) => {
  const plan = planFor(pipelineOf([name]), 1);
  const drawing = drawStationLabels(plan.stations, labelsOf(name), { style, colors }, 0.05);
  const plate = drawing.plates.get(name);
  const box = new Box3().setFromObject(plate ?? new Object3D());
  expect(plan.stations[0]?.area.width).toBeCloseTo(7.4);
  expect(box.max.x - box.min.x).toBeLessThanOrEqual(widest);
});

// Scenario: scene/workshop-hall / Подписи с номерами
test("Подпись лежит на полу на своём месте", () => {
  const plate = plateOf(draw(), "implement");
  const { x, y, z } = inHall(plate, 0, 0);
  const place = stations[1]?.label;
  expect([x, z]).toEqual([place?.x, place?.z]);
  expect(y).toBeGreaterThan(0.05);
  expect(y).toBeLessThan(0.1);
});

// Scenario: scene/workshop-hall / Подписи с номерами
test.each([
  ["краской на полу номер стоит в кружке", "painted", ["1.", "specify"], 1],
  ["на табличке номер стоит перед названием", "plate", ["1. specify"], 0],
] as const)("Вид подписи можно сменить: %s", (_case, style, texts, circlesCount) => {
  const [station] = stations;
  drawStationLabels(station ? [station] : [], labelsOf("specify"), { style, colors }, 0.05);
  expect(written).toEqual(texts);
  expect(circles).toBe(circlesCount);
});

// Scenario: scene/workshop-hall / Подписи с номерами
test.each([
  ["короткое стоит в одной строке", "deliver", ["deliver"]],
  ["длинное делится после дефиса", "integration-verification", ["integration-", "verification"]],
  [
    "длинное делится по пробелу",
    "проверка интеграции сервисов",
    ["проверка", "интеграции сервисов"],
  ],
  ["длинное без дефиса и пробела не делится", "a".repeat(40), ["a".repeat(40)]],
])("Название краской на полу: %s", (_case, name, lines) => {
  const plan = planFor(pipelineOf([name]), 1);
  drawStationLabels(plan.stations, labelsOf(name), { style: "painted", colors }, 0.05);
  expect(written).toEqual(["1.", ...lines]);
});

const isOutlined = (plate: Object3D) => plate.getObjectByName("outline")?.visible;

// Scenario: scene/station-choice / Обводка подписи под указателем
test("Обведена только названная подпись", () => {
  const drawing = draw();
  drawing.outline("implement");
  expect(isOutlined(plateOf(drawing, "implement"))).toBe(true);
  expect(isOutlined(plateOf(drawing, "specify"))).toBe(false);
  drawing.outline(undefined);
  expect(isOutlined(plateOf(drawing, "implement"))).toBe(false);
});
