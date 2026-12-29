import { describe, expect, test } from "vitest";
import { createThingChoice, createThingClick, type HallThing } from "./thing-choice.ts";

const cube = (name: string): HallThing => ({ kind: "cube", name });

const start = { x: 200, y: 100 };
const shifted = (distance: number) => ({ x: start.x + distance, y: start.y });

/** Указатель нажат над кубом 170 или над другим местом. */
function pressOver(thing: HallThing | undefined = cube("170"), isMainButton = true) {
  const click = createThingClick();
  click.press({ point: start, thing, isMainButton });
  return click;
}

describe("Щелчок по кубу", () => {
  // Scenario: scene/cube-choice / Граница между щелчком и осмотром
  test.each([
    [0, cube("170")],
    [4, cube("170")],
    [5, undefined],
    [40, undefined],
  ])("Указатель отпущен в %i точках от места нажатия", (distance, chosen) => {
    expect(pressOver().release(shifted(distance))).toEqual(chosen);
  });

  // Scenario: scene/cube-choice / Граница между щелчком и осмотром
  test("Нажата не основная кнопка мыши: задача не выбрана", () => {
    expect(pressOver(cube("170"), false).release(start)).toBeUndefined();
  });

  // Scenario: scene/cube-choice / Граница между щелчком и осмотром
  test("Нажали над полом: задача не выбрана, где бы ни отпустили", () => {
    const click = createThingClick();
    click.press({ point: start, thing: undefined, isMainButton: true });
    expect(click.release(shifted(3))).toBeUndefined();
  });

  // Scenario: scene/cube-choice / Граница между щелчком и осмотром
  test("Указатель ушёл на 10 точек и вернулся: задача не выбрана", () => {
    const click = pressOver();
    click.move({ x: start.x, y: start.y + 10 });
    click.move(start);
    expect(click.release(start)).toBeUndefined();
  });

  // Scenario: scene/cube-choice / Граница между щелчком и осмотром
  test("Второй палец коснулся экрана: это осмотр, задача не выбрана", () => {
    const click = pressOver();
    click.press({ point: shifted(100), thing: cube("171"), isMainButton: false });
    expect(click.release(start)).toBeUndefined();
  });

  // Scenario: scene/cube-choice / Граница между щелчком и осмотром
  test("Кнопку отпустили второй раз: задача выбрана один раз", () => {
    const click = pressOver();
    expect(click.release(start)).toEqual(cube("170"));
    expect(click.release(start)).toBeUndefined();
  });
});

const onlyCubes =
  (...names: string[]) =>
  ({ name }: HallThing) =>
    names.includes(name);
const inHall = onlyCubes("170", "171");

describe("Обводка куба", () => {
  // Scenario: scene/cube-choice / Обводка под указателем
  test("Обводка под указателем: указатель перешёл с куба на куб", () => {
    const choice = createThingChoice();
    choice.pointAt(cube("170"));
    expect(choice.outlined(inHall)).toEqual(cube("170"));
    choice.pointAt(cube("171"));
    expect(choice.outlined(inHall)).toEqual(cube("171"));
  });

  // Scenario: scene/cube-choice / Мышь и клавиатура указывают на разные кубы
  test("Мышь и клавиатура указывают на разные кубы: обведён последний", () => {
    const choice = createThingChoice();
    choice.pointAt(cube("170"));
    choice.focusOn(cube("171"));
    expect(choice.outlined(inHall)).toEqual(cube("171"));
  });

  // Scenario: scene/cube-choice / Мышь и клавиатура указывают на разные кубы
  test("Сначала клавиатура на 171, потом мышь на 170: обведён 170", () => {
    const choice = createThingChoice();
    choice.focusOn(cube("171"));
    choice.pointAt(cube("170"));
    expect(choice.outlined(inHall)).toEqual(cube("170"));
  });

  // Scenario: scene/cube-choice / Мышь и клавиатура указывают на разные кубы
  test("Мышь и клавиатура указывают на один куб, мышь ушла: куб остаётся обведён", () => {
    const choice = createThingChoice();
    choice.focusOn(cube("170"));
    choice.pointAt(cube("170"));
    choice.pointAt(undefined);
    expect(choice.outlined(inHall)).toEqual(cube("170"));
  });

  // Scenario: scene/cube-choice / Мышь и клавиатура указывают на разные кубы
  test("Мышь двигается по тому же кубу: клавиатура, выбравшая позже, остаётся главной", () => {
    const choice = createThingChoice();
    choice.pointAt(cube("170"));
    choice.focusOn(cube("171"));
    choice.pointAt(cube("170"));
    expect(choice.outlined(inHall)).toEqual(cube("171"));
  });
});

describe("Когда обводки нет", () => {
  // Scenario: scene/cube-choice / Указатель ушёл с куба
  test("Указатель ушёл с куба", () => {
    const choice = createThingChoice();
    choice.pointAt(cube("170"));
    choice.pointAt(undefined);
    expect(choice.outlined(inHall)).toBeUndefined();
  });

  // Scenario: scene/cube-choice / Указатель ушёл с куба
  test("Выбор с клавиатуры ушёл со строки", () => {
    const choice = createThingChoice();
    choice.focusOn(cube("170"));
    choice.focusOn(undefined);
    expect(choice.outlined(inHall)).toBeUndefined();
  });

  // Scenario: scene/cube-choice / Обведённый куб унесли
  test("Обведённый куб унесли", () => {
    const choice = createThingChoice();
    choice.pointAt(cube("170"));
    expect(choice.outlined(onlyCubes("171"))).toBeUndefined();
  });

  // Scenario: scene/cube-choice / При открытой карточке обводки нет
  test("При открытой карточке обводки нет, а после закрытия куб снова обведён", () => {
    const choice = createThingChoice();
    choice.pointAt(cube("170"));
    choice.noticeWindow(true);
    expect(choice.outlined(inHall)).toBeUndefined();
    choice.noticeWindow(false);
    expect(choice.outlined(inHall)).toEqual(cube("170"));
  });

  // Scenario: scene/cube-choice / У задачи без куба обводки нет
  test.each([
    ["мышь ни на что не указывает", undefined],
    ["мышь стоит над другим кубом", cube("171")],
  ])("Выбор стоит на строке задачи без куба, %s: обводки нет", (_case, pointed) => {
    const choice = createThingChoice();
    choice.focusOn(cube("170"));
    choice.pointAt(pointed);
    expect(choice.outlined(onlyCubes("171"))).toBeUndefined();
  });
});
