// @vitest-environment jsdom
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PerspectiveCamera,
  Vector2,
  Vector3,
} from "three";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { planWith } from "../../../tests/fixtures/situations.ts";
import { findModelSet } from "../model-sets.ts";
import type { ShownCube } from "../movement/crew-hall.ts";
import { type PropRole, propRoles } from "../roles.ts";
import type { Hands } from "./drawn-cubes.ts";
import type { PropModels } from "./model-files.ts";
import { createTaskDrawing } from "./task-drawing.ts";
import { type Look, pickThing } from "./thing-picking.ts";

const plan = planWith(1, 1);
const cubeSize = 0.6;

function modelOf(role: PropRole): Group {
  const material = new MeshStandardMaterial({ name: role === "taskCube" ? "number" : role });
  const box = new BoxGeometry(cubeSize, cubeSize, cubeSize).translate(0, cubeSize / 2, 0);
  return new Group().add(new Mesh(box, material));
}
const models = Object.fromEntries(propRoles.map((role) => [role, modelOf(role)])) as PropModels;

beforeEach(() => {
  // В тесте нет холста, поэтому номера на гранях не нарисованы.
  const pen = { fillRect: () => {}, fillText: () => {}, measureText: () => ({ width: 100 }) };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(pen as never);
});
afterEach(() => vi.restoreAllMocks());

/** Человек смотрит на зал с высоты и щёлкает ровно туда, где видна эта точка. */
function clickAt(target: Vector3, from: Vector3) {
  const camera = new PerspectiveCamera(32, 1.6);
  camera.position.copy(from);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return { point: new Vector2(0, 0), camera };
}

/** Зал, на полу которого подписей нет. */
const pickCube = (cubes: ReadonlyMap<string, Object3D>, obstacles: Object3D[], look: Look) =>
  pickThing({ cubes, stationLabels: new Map(), obstacles }, look)?.name;

const drawing = () => createTaskDrawing(models, findModelSet("gnomes").passports);
type Drawing = ReturnType<typeof drawing>;

const middleOf = (shown: Drawing, taskNumber: string): Vector3 => {
  const cube = shown.cubes().get(taskNumber);
  if (!cube) throw new Error(`Куба ${taskNumber} в зале нет`);
  return cube.position.clone().add(new Vector3(0, cubeSize / 2, 0));
};

/** Кубы в руках стоят там, куда их поставил тест. */
function carryCubes(places: Record<string, Partial<Hands>>) {
  const shown = drawing();
  const cubes = Object.keys(places).map(
    (taskNumber): ShownCube => ({ taskNumber, place: undefined, sign: undefined }),
  );
  shown.show({ cubes, plan }, (taskNumber) => ({
    x: 0,
    y: 0,
    z: 0,
    turn: 0,
    ...places[taskNumber],
  }));
  return shown;
}

const wall = (z: number) => {
  const gnome = new Mesh(new BoxGeometry(2, 4, 0.2), new MeshStandardMaterial());
  gnome.position.z = z;
  return gnome;
};

// Scenario: scene/cube-choice / Ближний из двух кубов
test("Ближний из двух кубов", () => {
  const shown = carryCubes({ "141": { z: -2 }, "155": { z: 2 } });
  const click = clickAt(middleOf(shown, "141"), new Vector3(0, 0.3, 10));
  expect(pickCube(shown.cubes(), [], click)).toBe("155");
});

// Scenario: scene/cube-choice / Куб в руках у гнома
test("Куб в руках у гнома", () => {
  const shown = carryCubes({ "170": { x: 3, y: 0.5, z: 1, turn: 1 } });
  const click = clickAt(middleOf(shown, "170"), new Vector3(0, 6, 10));
  expect(pickCube(shown.cubes(), [], click)).toBe("170");
});

// Scenario: scene/cube-choice / Куб в руках у гнома
test("Щелчок в место, откуда куб унесли: задача не выбрана", () => {
  const shown = carryCubes({ "170": { x: 3 } });
  const click = clickAt(middleOf(shown, "170"), new Vector3(0, 6, 10));
  const cube: ShownCube = { taskNumber: "170", place: undefined, sign: undefined };
  shown.show({ cubes: [cube], plan }, () => ({ x: -3, y: 0, z: 0, turn: 0 }));
  expect(pickCube(shown.cubes(), [], click)).toBeUndefined();
});

// Scenario: scene/cube-choice / Гном заслоняет куб
test("Гном заслоняет куб", () => {
  const shown = carryCubes({ "170": {} });
  const click = clickAt(middleOf(shown, "170"), new Vector3(0, 0.3, 10));
  expect(pickCube(shown.cubes(), [wall(2)], click)).toBeUndefined();
});

// Scenario: scene/cube-choice / Гном заслоняет куб
test("Гном стоит за кубом: выбран куб", () => {
  const shown = carryCubes({ "170": {} });
  const click = clickAt(middleOf(shown, "170"), new Vector3(0, 0.3, 10));
  expect(pickCube(shown.cubes(), [wall(-2)], click)).toBe("170");
});

// Scenario: scene/cube-choice / Гном заслоняет куб
test("Скрытая стена между человеком и кубом: выбран куб", () => {
  const shown = carryCubes({ "170": {} });
  const hidden = new Group().add(wall(2));
  hidden.visible = false;
  const click = clickAt(middleOf(shown, "170"), new Vector3(0, 0.3, 10));
  expect(pickCube(shown.cubes(), [new Group().add(hidden)], click)).toBe("170");
});

// Scenario: scene/cube-choice / Ближний из двух кубов
test("Щелчок по знаку причины над кубом: задача не выбрана", () => {
  const shown = drawing();
  const cube: ShownCube = {
    taskNumber: "155",
    place: { kind: "waiting", index: 0 },
    sign: "escalationSign",
  };
  shown.show({ cubes: [cube], plan }, () => undefined);
  const from = middleOf(shown, "155").add(new Vector3(0, 6, 10));
  const { camera } = clickAt(middleOf(shown, "155"), from);
  shown.faceCamera(camera);
  const sign = shown.group.getObjectByName("sign 155");
  const click = clickAt(sign?.position ?? new Vector3(), from);
  expect(pickCube(shown.cubes(), [shown.signs], click)).toBeUndefined();
});

// Scenario: scene/cube-choice / Куб в стопке ждущих задач
test.each([
  ["нижнему", "141"],
  ["среднему", "155"],
  ["верхнему", "160"],
])("Щелчок по %s кубу стопки", (_case, taskNumber) => {
  const shown = drawing();
  const cubes = ["141", "155", "160"].map(
    (number, index): ShownCube => ({
      taskNumber: number,
      place: { kind: "pile", index },
      sign: "infraSign",
    }),
  );
  shown.show({ cubes, plan }, () => undefined);
  const middle = middleOf(shown, taskNumber);
  const click = clickAt(middle, middle.clone().add(new Vector3(0, 0, 10)));
  expect(pickCube(shown.cubes(), [], click)).toBe(taskNumber);
});

// Scenario: scene/cube-choice / Обведённый куб унесли
test("Обведённый куб переставили: обводка остаётся на нём", () => {
  const shown = carryCubes({ "170": {}, "171": { x: 2 } });
  const isOutlined = (taskNumber: string) =>
    shown.cubes().get(taskNumber)?.getObjectByName("outline")?.visible ?? false;
  shown.outline("170");
  const cubes: ShownCube[] = [
    { taskNumber: "170", place: { kind: "waiting", index: 0 }, sign: undefined },
    { taskNumber: "171", place: undefined, sign: undefined },
  ];
  shown.show({ cubes, plan }, () => ({ x: 2, y: 0, z: 0, turn: 0 }));
  expect([isOutlined("170"), isOutlined("171")]).toEqual([true, false]);
  shown.outline(undefined);
  expect(isOutlined("170")).toBe(false);
});

// Scenario: scene/cube-choice / Обведённый куб унесли
test("Куб вынесли из зала: выбрать его больше нельзя", () => {
  const shown = carryCubes({ "170": {}, "171": { x: 2 } });
  const cube: ShownCube = { taskNumber: "171", place: undefined, sign: undefined };
  shown.show({ cubes: [cube], plan }, () => undefined);
  expect([...shown.cubes().keys()]).toEqual(["171"]);
});

// Scenario: scene/cube-choice / Обводка под указателем
test("Обведён куб, который уже стоит в зале, а остальные нет", () => {
  const shown = carryCubes({ "170": {}, "171": { x: 2 } });
  shown.outline("171");
  const outlines = [...shown.cubes().values()].map((cube) => cube.getObjectByName("outline"));
  expect(outlines.map((outline) => outline?.visible)).toEqual([false, true]);
});

// Scenario: scene/cube-choice / Обводка под указателем
test("Щелчок по обводке рядом с кубом: задача не выбрана", () => {
  const shown = carryCubes({ "170": {} });
  shown.outline("170");
  const beside = middleOf(shown, "170").add(new Vector3(cubeSize / 2 + 0.02, 0, 0));
  const click = clickAt(beside, beside.clone().add(new Vector3(0, 0, 10)));
  expect(pickCube(shown.cubes(), [], click)).toBeUndefined();
});
