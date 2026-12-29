import type { ValueOf } from "../shared/named-values.ts";

/** Что в зале можно выбрать: куб задачи или подпись участка. */
export const ThingKind = { cube: "cube", stationLabel: "stationLabel" } as const;

/** Предмет зала. Куб назван номером задачи, а подпись участка названием этапа. */
export type HallThing = { kind: ValueOf<typeof ThingKind>; name: string };

export const isSameThing = (first: HallThing | undefined, second: HallThing | undefined) =>
  first?.kind === second?.kind && first?.name === second?.name;

/** Точка экрана. */
export type ScreenPoint = { x: number; y: number };

/** Указатель, который ушёл от места нажатия на столько точек экрана, осматривает зал. */
const clickLimit = 5;

type Press = {
  point: ScreenPoint;
  /** Предмет под указателем. */
  thing: HallThing | undefined;
  isMainButton: boolean;
};

// Requirement: scene/cube-choice / Щелчок по кубу
// Requirement: scene/station-choice / Щелчок по подписи участка
/** Отличает щелчок по предмету от осмотра зала. */
export function createThingClick() {
  let pressed: Press | undefined;

  function press(next: Press) {
    // Второй палец или другая кнопка значат, что человек поворачивает или сдвигает зал.
    pressed = next.isMainButton && !pressed ? next : undefined;
  }

  function move({ x, y }: ScreenPoint) {
    if (pressed && Math.hypot(x - pressed.point.x, y - pressed.point.y) >= clickLimit) cancel();
  }

  function cancel() {
    pressed = undefined;
  }

  /** Предмет, который человек выбрал этим щелчком. */
  function release(point: ScreenPoint): HallThing | undefined {
    move(point);
    const chosen = pressed?.thing;
    cancel();
    return chosen;
  }

  return { press, move, cancel, release };
}

/** Чем человек указывает на предмет. */
const Pointer = { mouse: "mouse", keyboard: "keyboard" } as const;
type Pointer = ValueOf<typeof Pointer>;

// Requirement: scene/cube-choice / Обводка куба
// Requirement: scene/cube-choice / Когда обводки нет
// Requirement: scene/station-choice / Обводка подписи
/** Знает, на какие предметы указывают мышь и клавиатура и какой из них обведён. */
export function createThingChoice() {
  const targets: Record<Pointer, HallThing | undefined> = { mouse: undefined, keyboard: undefined };
  let last: Pointer = Pointer.mouse;
  let isWindowOpen = false;

  function aim(pointer: Pointer, thing: HallThing | undefined) {
    if (isSameThing(targets[pointer], thing)) return;
    targets[pointer] = thing;
    last = pointer;
  }

  /** Поверх зала открылось или закрылось окно: карточка задачи или окно этапа. */
  function noticeWindow(isOpen: boolean) {
    isWindowOpen = isOpen;
  }

  /** Обведённый предмет. `isInHall` отвечает, есть ли он сейчас в зале. */
  function outlined(isInHall: (thing: HallThing) => boolean): HallThing | undefined {
    const { mouse, keyboard } = targets;
    if (isWindowOpen) return undefined;
    // Выбор стоит на строке задачи без куба. Обводка у другого куба говорила бы не о ней.
    if (keyboard && !isInHall(keyboard)) return undefined;
    const aimed = targets[last] ?? mouse ?? keyboard;
    return aimed && isInHall(aimed) ? aimed : undefined;
  }

  return {
    pointAt: (thing: HallThing | undefined) => aim(Pointer.mouse, thing),
    /** Выбор с клавиатуры встал на строку задачи или на кнопку участка или ушёл с неё. */
    focusOn: (thing: HallThing | undefined) => aim(Pointer.keyboard, thing),
    noticeWindow,
    outlined,
    /** Стоит ли над этим предметом указатель мыши. */
    isPointed: (thing: HallThing) => isSameThing(targets.mouse, thing),
  };
}
