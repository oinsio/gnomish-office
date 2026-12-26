// @vitest-environment jsdom
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { manyStages } from "../../../tests/fixtures/situations.ts";
import { findModelSet } from "../model-sets.ts";
import type { ShownCube } from "../movement/crew-hall.ts";
import { buildFloorPlan } from "../plan/floor-plan.ts";
import { type PropRole, propRoles } from "../roles.ts";
import type { PropModels } from "./model-files.ts";
import { createTaskDrawing } from "./task-drawing.ts";

const plan = buildFloorPlan(manyStages(1), 1);

/** Модель из одного кубика, у которого так называется материал. */
function modelOf(role: PropRole): Group {
  const material = new MeshStandardMaterial({ name: role === "taskCube" ? "number" : role });
  const model = new Group();
  model.add(new Mesh(new BoxGeometry(0.6, 0.6, 0.6).translate(0, 0.3, 0), material));
  return model;
}
const models = Object.fromEntries(propRoles.map((role) => [role, modelOf(role)])) as PropModels;

type Painted = { colors: string[]; texts: string[] };
let painted: Painted;

beforeEach(() => {
  painted = { colors: [], texts: [] };
  // В тесте нет холста, поэтому перо только запоминает, чем и что рисовали.
  const pen = {
    set fillStyle(color: string) {
      painted.colors.push(color);
    },
    fillRect: () => undefined,
    fillText: (text: string) => painted.texts.push(text),
    measureText: () => ({ width: 100 }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
});
afterEach(() => vi.restoreAllMocks());

const waitingCube = (index = 0): ShownCube => ({
  taskNumber: "155",
  place: { kind: "waiting", index },
  sign: "escalationSign",
});

function show(...cubes: ShownCube[]) {
  const drawing = createTaskDrawing(models, findModelSet("gnomes").passports);
  drawing.show({ cubes, plan }, () => undefined);
  return drawing;
}

const named = (group: Group, name: string): Object3D => {
  const found = group.getObjectByName(name);
  if (!found) throw new Error(`Не нарисовано: ${name}`);
  return found;
};

function lookFrom(x: number, y: number, z: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(45, 1.6);
  const { cube } = plan.waitingSpots[0] ?? { cube: { x: 0, z: 0 } };
  camera.position.set(cube.x + x, y, cube.z + z);
  camera.lookAt(cube.x, 0, cube.z);
  camera.updateMatrixWorld();
  return camera;
}

describe("Знак причины", () => {
  // Scenario: scene/task-cubes / Знак повёрнут к человеку
  test.each([
    ["спереди", 0, 6, 10],
    ["сзади", 0, 6, -10],
    ["слева", -10, 3, 0],
    ["почти сверху", 0, 12, 1.8],
  ])("Знак повёрнут к человеку: камера %s", (_case, x, y, z) => {
    const drawing = show(waitingCube());
    const camera = lookFrom(x, y, z);
    drawing.faceCamera(camera);
    const sign = named(drawing.group, "sign 155");
    drawing.group.updateMatrixWorld(true);
    const front = new Vector3(0, 0, 1).applyQuaternion(sign.getWorldQuaternion(new Quaternion()));
    const toCamera = camera.position.clone().sub(sign.getWorldPosition(new Vector3())).normalize();
    expect(front.dot(toCamera)).toBeCloseTo(1);
  });

  // Scenario: scene/task-cubes / Знак повёрнут к человеку
  test("Камера почти сверху: знак не закрывает верх куба с номером", () => {
    const drawing = show(waitingCube());
    const camera = lookFrom(0, 12, 1.8);
    drawing.faceCamera(camera);
    drawing.group.updateMatrixWorld(true);
    const onScreen = (name: string, up: number) => {
      const point = named(drawing.group, name).getWorldPosition(new Vector3());
      point.y += up;
      return point.project(camera).y * Math.tan((45 / 2) * (Math.PI / 180)) * 12;
    };
    // Половина куба 0,25 метра, а половина знака 0,35 метра.
    expect(onScreen("sign 155", 0) - onScreen("cube 155", 0.5)).toBeGreaterThan(0.6);
  });

  // Scenario: scene/task-cubes / Знак повёрнут к человеку
  test("Камера смотрит сверху и сбоку от куба: знак на экране стоит прямо", () => {
    const drawing = show(waitingCube());
    const camera = lookFrom(0, 12, 1.8);
    camera.position.x += 4;
    camera.updateMatrixWorld();
    drawing.faceCamera(camera);
    const sign = named(drawing.group, "sign 155");
    drawing.group.updateMatrixWorld(true);
    const bottom = sign.localToWorld(new Vector3(0, 0, 0)).project(camera);
    const top = sign.localToWorld(new Vector3(0, 0.3, 0)).project(camera);
    expect(top.x - bottom.x).toBeCloseTo(0, 2);
    expect(top.y).toBeGreaterThan(bottom.y);
  });

  // Scenario: scene/task-cubes / Знак по причине остановки
  test("Причина сменилась: над кубом один новый знак", () => {
    const drawing = show(waitingCube());
    const before = named(drawing.group, "sign 155");
    drawing.show({ cubes: [{ ...waitingCube(), sign: "infraSign" }], plan }, () => undefined);
    const signs: Object3D[] = [];
    drawing.group.traverse((part) => part.name === "sign 155" && signs.push(part));
    expect(signs).toHaveLength(1);
    expect(signs[0]).not.toBe(before);
  });

  // Scenario: scene/task-cubes / Мест ожидания не хватает
  test("Знаки стопки висят над её верхом в том же порядке, что и кубы", () => {
    const inPile = (taskNumber: string, index: number): ShownCube => ({
      taskNumber,
      place: { kind: "pile", index },
      sign: "infraSign",
    });
    const drawing = show(inPile("1", 0), inPile("2", 1), inPile("3", 2), inPile("4", 3));
    drawing.faceCamera(lookFrom(0, 3, 12));
    const heights = ["1", "2", "3", "4"].map(
      (number) => named(drawing.group, `sign ${number}`).position.y,
    );
    // Верх стопки из трёх кубов на высоте 1,44 метра, а у куба 4 своя стопка высотой 0,48.
    expect(heights.map((height) => Number(height.toFixed(2)))).toEqual([2.04, 2.74, 3.44, 1.08]);
  });

  // Scenario: scene/task-cubes / Знак по причине остановки
  test("Куб взяли: знака нет", () => {
    const drawing = show(waitingCube());
    drawing.show(
      { cubes: [{ taskNumber: "155", place: undefined, sign: undefined }], plan },
      () => ({
        x: 1,
        y: 2,
        z: 3,
        turn: 0,
      }),
    );
    expect(drawing.group.getObjectByName("sign 155")).toBeUndefined();
    expect(named(drawing.group, "cube 155").position).toMatchObject({ x: 1, y: 2, z: 3 });
  });
});

describe("Куб", () => {
  // Scenario: scene/task-cubes / Цвет не меняется при переносе
  test("Цвет не меняется при переносе", () => {
    const bench = { kind: "bench", stationIndex: 0, index: 0 } as const;
    const drawing = show({ taskNumber: "170", place: bench, sign: undefined });
    const cube = named(drawing.group, "cube 170");
    // 170 делится на 6 с остатком 2, поэтому цвет третий.
    expect(painted).toMatchObject({ texts: ["170"], colors: expect.arrayContaining(["#f2c14e"]) });
    painted.colors.length = 0;
    drawing.show({ cubes: [{ ...waitingCube(), taskNumber: "170" }], plan }, () => undefined);
    expect(named(drawing.group, "cube 170")).toBe(cube);
    expect(painted.colors).toEqual([]);
  });

  // Scenario: scene/task-cubes / Мест ожидания не хватает
  test("Ждущий куб стоит на ковре, а стопка на полу", () => {
    const { group } = show(waitingCube(), {
      taskNumber: "1",
      place: { kind: "pile", index: 0 },
      sign: undefined,
    });
    // Верх ковра в этом наборе моделей стоит на высоте 0,6 метра, умноженной на его размер.
    expect(named(group, "cube 155").position.y).toBeGreaterThan(0);
    expect(named(group, "cube 1").position.y).toBe(0);
  });

  // Scenario: scene/task-cubes / Мест ожидания не хватает
  test("Кубы в стопке стоят друг на друге", () => {
    const inPile = (taskNumber: string, index: number): ShownCube => ({
      taskNumber,
      place: { kind: "pile", index },
      sign: undefined,
    });
    const { group } = show(inPile("1", 0), inPile("2", 1), inPile("3", 2));
    const heights = ["1", "2", "3"].map((number) => named(group, `cube ${number}`).position.y);
    expect(heights.map((height) => Number(height.toFixed(2)))).toEqual([0, 0.48, 0.96]);
  });

  // Scenario: scene/task-moves / Чужой куб уносят за дверь
  test("Куб унесли: его больше не рисуют", () => {
    const drawing = show(waitingCube());
    drawing.show({ cubes: [], plan }, () => undefined);
    expect(drawing.group.getObjectByName("cube 155")).toBeUndefined();
    expect(drawing.group.getObjectByName("sign 155")).toBeUndefined();
  });
});
