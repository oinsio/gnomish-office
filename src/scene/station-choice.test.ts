import { expect, test } from "vitest";
import { createThingChoice, createThingClick, type HallThing } from "./thing-choice.ts";

const cube: HallThing = { kind: "cube", name: "170" };
const label = (name: string): HallThing => ({ kind: "stationLabel", name });
const everything = () => true;

// Scenario: scene/station-choice / Граница между щелчком по подписи и осмотром
test.each([
  [4, label("implement")],
  [5, undefined],
  [40, undefined],
])("Указатель сдвинулся на %i точек", (shift, chosen) => {
  const click = createThingClick();
  click.press({ point: { x: 10, y: 20 }, thing: label("implement"), isMainButton: true });
  expect(click.release({ x: 10 + shift, y: 20 })).toEqual(chosen);
});

// Scenario: scene/station-choice / Граница между щелчком по подписи и осмотром
test("Указатель ушёл на 40 точек и вернулся: этап не выбран", () => {
  const click = createThingClick();
  click.press({ point: { x: 10, y: 20 }, thing: label("implement"), isMainButton: true });
  click.move({ x: 50, y: 20 });
  expect(click.release({ x: 10, y: 20 })).toBeUndefined();
});

// Scenario: scene/station-choice / Щелчок по подписи открывает окно этапа
test("Нажата не основная кнопка мыши: этап не выбран", () => {
  const click = createThingClick();
  click.press({ point: { x: 10, y: 20 }, thing: label("implement"), isMainButton: false });
  expect(click.release({ x: 10, y: 20 })).toBeUndefined();
});

/** Указатель стоит над подписью участка `implement`. */
function pointAtLabel() {
  const choice = createThingChoice();
  choice.pointAt(label("implement"));
  return choice;
}

// Scenario: scene/station-choice / Обводка подписи под указателем
test("Обводка подписи под указателем", () => {
  const choice = pointAtLabel();
  expect(choice.outlined(everything)).toEqual(label("implement"));
  expect(choice.isPointed(label("implement"))).toBe(true);
  expect(choice.isPointed(label("specify"))).toBe(false);
});

// Scenario: scene/station-choice / Указатель перешёл с подписи на куб
test("Указатель перешёл с подписи на куб", () => {
  const choice = pointAtLabel();
  choice.pointAt(cube);
  expect(choice.outlined(everything)).toEqual(cube);
});

// Scenario: scene/station-choice / Указатель перешёл с подписи на куб
test("Этап назван так же, как задача: куб и подпись не путаются", () => {
  const choice = createThingChoice();
  choice.pointAt(label("170"));
  choice.pointAt(cube);
  expect(choice.outlined(everything)).toEqual(cube);
  expect(choice.isPointed(label("170"))).toBe(false);
});

// Scenario: scene/station-choice / Указатель ушёл с подписи
test("Указатель ушёл с подписи", () => {
  const choice = pointAtLabel();
  choice.pointAt(undefined);
  expect(choice.outlined(everything)).toBeUndefined();
});

// Scenario: scene/station-choice / Обводки нет, пока открыто окно этапа
test("Обводки нет, пока открыто окно этапа", () => {
  const choice = pointAtLabel();
  choice.noticeWindow(true);
  expect(choice.outlined(everything)).toBeUndefined();
  choice.noticeWindow(false);
  expect(choice.outlined(everything)).toEqual(label("implement"));
});

// Scenario: scene/station-choice / Обводки нет, пока открыта карточка
test("Обводки нет, пока открыта карточка", () => {
  const choice = createThingChoice();
  choice.noticeWindow(true);
  choice.pointAt(label("implement"));
  expect(choice.outlined(everything)).toBeUndefined();
});

// Scenario: scene/station-choice / Обводка подписи под указателем
test("Указатель и клавиатура на разных подписях: обведена последняя", () => {
  const choice = pointAtLabel();
  choice.focusOn(label("specify"));
  expect(choice.outlined(everything)).toEqual(label("specify"));
  choice.pointAt(undefined);
  choice.pointAt(label("implement"));
  expect(choice.outlined(everything)).toEqual(label("implement"));
});

// Scenario: scene/station-choice / Обводка подписи под указателем
test("Зал перестроился, и участка больше нет: обводки нет", () => {
  const choice = pointAtLabel();
  expect(choice.outlined(({ name }) => name !== "implement")).toBeUndefined();
});

// Scenario: scene/station-choice / Указатель перешёл с подписи на куб
test("Выбор на строке задачи, указатель пришёл на подпись: обведена подпись", () => {
  const choice = createThingChoice();
  choice.focusOn(cube);
  choice.pointAt(label("implement"));
  expect(choice.outlined(everything)).toEqual(label("implement"));
});
