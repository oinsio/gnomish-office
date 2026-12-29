import { BoxGeometry, Group, Mesh, PerspectiveCamera, PlaneGeometry, Vector2 } from "three";
import { expect, test } from "vitest";
import { pickThing } from "./thing-picking.ts";

/** Подпись участка `implement` лежит посередине зала, и человек смотрит на неё сверху. */
const plate = new Mesh(new PlaneGeometry(4, 1).rotateX(-Math.PI / 2));
const stationLabels = new Map([["implement", plate]]);
const camera = new PerspectiveCamera(32, 1.6);
camera.position.set(0, 10, 10);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();
const atMiddle = { camera, point: new Vector2(0, 0) };

/** Предмет стоит на подписи и закрывает её середину. */
const standing = () => new Mesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
const label = { kind: "stationLabel", name: "implement" };

// Scenario: scene/station-choice / Куб стоит на подписи
test("Куб стоит на подписи", () => {
  const cubes = new Map([["170", standing()]]);
  expect(pickThing({ cubes, stationLabels, obstacles: [] }, atMiddle)).toEqual({
    kind: "cube",
    name: "170",
  });
});

// Scenario: scene/station-choice / Гном стоит на подписи
test("Гном стоит на подписи", () => {
  const obstacles = [new Group().add(standing())];
  expect(pickThing({ cubes: new Map(), stationLabels, obstacles }, atMiddle)).toBeUndefined();
});

// Scenario: scene/station-choice / Гном стоит на подписи
test("Гном закрывает и куб, и подпись: ничего не выбрано", () => {
  const cubes = new Map([["170", standing()]]);
  const gnome = standing();
  gnome.position.set(0, 2, 2);
  expect(pickThing({ cubes, stationLabels, obstacles: [gnome] }, atMiddle)).toBeUndefined();
});

// Scenario: scene/station-choice / Щелчок по подписи открывает окно этапа
test("Над подписью никого нет: выбрана подпись", () => {
  const farCube = standing();
  farCube.position.set(5, 0, 0);
  const cubes = new Map([["170", farCube]]);
  expect(pickThing({ cubes, stationLabels, obstacles: [] }, atMiddle)).toEqual(label);
});

// Scenario: scene/station-choice / Щелчок по полу рядом с подписью
test("Указатель на полу рядом с подписью: ничего не выбрано", () => {
  const aside = { camera, point: new Vector2(0, 0.9) };
  expect(pickThing({ cubes: new Map(), stationLabels, obstacles: [] }, aside)).toBeUndefined();
});
