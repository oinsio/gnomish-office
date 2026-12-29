// @vitest-environment jsdom
import { PerspectiveCamera } from "three";
import { expect, test, vi } from "vitest";
import type { HallThing } from "../thing-choice.ts";
import type { Look } from "./thing-picking.ts";
import { followPointer } from "./thing-pointing.ts";

const cube = (name: string): HallThing => ({ kind: "cube", name });

/** Холст 200 на 100 точек, который стоит в 10 точках от края. В его левой половине виден куб 170. */
function showCanvas() {
  const canvas = document.createElement("canvas");
  canvas.getBoundingClientRect = () => new DOMRect(10, 0, 200, 100);
  const choose = vi.fn();
  const pick = vi.fn(({ point }: Look) => (point.x < 0 ? cube("170") : undefined));
  let outlined: string | undefined;
  const pointing = followPointer({
    canvas,
    camera: new PerspectiveCamera(),
    pick,
    isInHall: ({ name }) => ["170", "171"].includes(name),
    outline: (thing) => {
      outlined = thing?.name;
    },
    choose,
    askFrame: () => pointing?.refresh(),
  });
  const send = (name: string, clientX: number, init: PointerEventInit = {}) =>
    canvas.dispatchEvent(
      new PointerEvent(name, { clientX, clientY: 50, isPrimary: true, button: 0, ...init }),
    );
  return { ...pointing, canvas, choose, pick, send, outlined: () => outlined };
}

const overCube = 60;
const overFloor = 160;

// Scenario: scene/cube-choice / Щелчок по кубу открывает карточку
test.each(["mouse", "touch"])("Нажали и отпустили над кубом, указатель %s", (pointerType) => {
  const { choose, send } = showCanvas();
  send("pointerdown", overCube, { pointerType });
  send("pointerup", overCube, { pointerType });
  expect(choose.mock.calls).toEqual([[cube("170")]]);
});

// Scenario: scene/cube-choice / Граница между щелчком и осмотром
test.each([
  ["правая кнопка мыши", { button: 2 }],
  ["второй палец", { isPrimary: false }],
])("Нажат не основной указатель, %s: задача не выбрана", (_case, init) => {
  const { choose, send } = showCanvas();
  send("pointerdown", overCube, init);
  send("pointerup", overCube, init);
  expect(choose).not.toHaveBeenCalled();
});

// Scenario: scene/cube-choice / Граница между щелчком и осмотром
test("Браузер прервал касание: задача не выбрана", () => {
  const { choose, send } = showCanvas();
  send("pointerdown", overCube);
  send("pointercancel", overCube);
  send("pointerup", overCube);
  expect(choose).not.toHaveBeenCalled();
});

// Scenario: scene/cube-choice / Поворот зала не открывает карточку
test("Указатель ушёл и вернулся до отпускания: задача не выбрана", () => {
  const { choose, send } = showCanvas();
  send("pointerdown", overCube);
  send("pointermove", overCube + 40);
  send("pointermove", overCube);
  send("pointerup", overCube);
  expect(choose).not.toHaveBeenCalled();
});

// Scenario: scene/cube-choice / Обводка под указателем
test("Над кубом указатель имеет вид руки, а над полом обычный", () => {
  const { canvas, send, outlined } = showCanvas();
  send("pointermove", overCube);
  expect([outlined(), canvas.style.cursor]).toEqual(["170", "pointer"]);
  send("pointermove", overFloor);
  expect([outlined(), canvas.style.cursor]).toEqual([undefined, ""]);
});

// Scenario: scene/cube-choice / Обводка под указателем
test("Куб обведён с клавиатуры, а мышь стоит над полом: указатель обычный", () => {
  const { canvas, send, focusOn, outlined } = showCanvas();
  send("pointermove", overFloor);
  focusOn(cube("171"));
  expect([outlined(), canvas.style.cursor]).toEqual(["171", ""]);
});

// Scenario: scene/cube-choice / Указатель ушёл с куба
test("Указатель ушёл с холста: обводки нет", () => {
  const { send, outlined } = showCanvas();
  send("pointermove", overCube);
  send("pointerleave", overCube);
  expect(outlined()).toBeUndefined();
});

// Scenario: scene/cube-choice / Указатель ушёл с куба
test("Камера сдвинулась под неподвижным указателем: куб под ним ищется заново", () => {
  const { pick, send, noticeCamera, refresh, outlined } = showCanvas();
  send("pointermove", overCube);
  pick.mockReturnValue(undefined);
  noticeCamera();
  refresh();
  expect(outlined()).toBeUndefined();
});

// Scenario: scene/cube-choice / При открытой карточке обводки нет
test("Карточка открыта и закрыта, указатель стоит над кубом: куб снова обведён", () => {
  const { send, noticeWindow, outlined } = showCanvas();
  send("pointermove", overCube);
  noticeWindow(true);
  expect(outlined()).toBeUndefined();
  noticeWindow(false);
  expect(outlined()).toBe("170");
});

// Scenario: scene/cube-choice / Щелчок по кубу открывает карточку
test("Сцену закрыли: щелчок по прежнему холсту задачу не выбирает", () => {
  const { choose, send, stop } = showCanvas();
  stop();
  send("pointerdown", overCube);
  send("pointerup", overCube);
  expect(choose).not.toHaveBeenCalled();
});

// Scenario: scene/cube-choice / Щелчок по кубу открывает карточку
test("Точка нажатия пересчитана в координаты камеры", () => {
  const { pick, send } = showCanvas();
  send("pointerdown", 60, { clientY: 25 });
  const { x, y } = pick.mock.calls[0]?.[0].point ?? {};
  expect([x, y]).toEqual([-0.5, 0.5]);
});
