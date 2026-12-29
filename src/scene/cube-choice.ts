import type { ValueOf } from "../shared/named-values.ts";

/** Точка экрана. */
export type ScreenPoint = { x: number; y: number };

/** Указатель, который ушёл от места нажатия на столько точек экрана, осматривает зал. */
const clickLimit = 5;

type Press = {
  point: ScreenPoint;
  /** Задача куба под указателем. */
  cube: string | undefined;
  isMainButton: boolean;
};

// Requirement: scene/cube-choice / Щелчок по кубу
/** Отличает щелчок по кубу от осмотра зала. */
export function createCubeClick() {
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

  /** Задача, которую человек выбрал этим щелчком. */
  function release(point: ScreenPoint): string | undefined {
    move(point);
    const chosen = pressed?.cube;
    cancel();
    return chosen;
  }

  return { press, move, cancel, release };
}

/** Чем человек указывает на куб. */
const Pointer = { mouse: "mouse", keyboard: "keyboard" } as const;
type Pointer = ValueOf<typeof Pointer>;

// Requirement: scene/cube-choice / Обводка куба
// Requirement: scene/cube-choice / Когда обводки нет
/** Знает, на какие кубы указывают мышь и клавиатура и какой из них обведён. */
export function createCubeChoice() {
  const targets: Record<Pointer, string | undefined> = { mouse: undefined, keyboard: undefined };
  let last: Pointer = Pointer.mouse;
  let isCardOpen = false;

  function aim(pointer: Pointer, taskNumber: string | undefined) {
    if (targets[pointer] === taskNumber) return;
    targets[pointer] = taskNumber;
    last = pointer;
  }

  /** Карточка открылась или закрылась. */
  function noticeCard(isOpen: boolean) {
    isCardOpen = isOpen;
  }

  /** Задача обведённого куба. `inHall` называет задачи, кубы которых сейчас в зале. */
  function outlined(inHall: ReadonlySet<string>): string | undefined {
    const { mouse, keyboard } = targets;
    if (isCardOpen) return undefined;
    // Выбор стоит на строке задачи без куба. Обводка у другого куба говорила бы не о ней.
    if (keyboard !== undefined && !inHall.has(keyboard)) return undefined;
    const aimed = targets[last] ?? mouse ?? keyboard;
    return aimed !== undefined && inHall.has(aimed) ? aimed : undefined;
  }

  return {
    pointAt: (taskNumber: string | undefined) => aim(Pointer.mouse, taskNumber),
    /** Выбор с клавиатуры встал на строку задачи или ушёл с неё. */
    focusOn: (taskNumber: string | undefined) => aim(Pointer.keyboard, taskNumber),
    noticeCard,
    outlined,
    /** Стоит ли над кубом этой задачи указатель мыши. */
    isPointed: (taskNumber: string) => targets.mouse === taskNumber,
  };
}
