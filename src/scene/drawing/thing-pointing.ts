import { type PerspectiveCamera, Vector2 } from "three";
import {
  createThingChoice,
  createThingClick,
  type HallThing,
  type ScreenPoint,
} from "../thing-choice.ts";
import type { Look } from "./thing-picking.ts";

type PointingSettings = {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  /** Куб или подпись участка, которые видно в этой точке. */
  pick: (look: Look) => HallThing | undefined;
  /** Есть ли этот предмет сейчас в зале. */
  isInHall: (thing: HallThing) => boolean;
  outline: (thing: HallThing | undefined) => void;
  /** Человек выбрал предмет щелчком. */
  choose: (thing: HallThing) => void;
  /** Нарисовать кадр, потому что обводка могла измениться. */
  askFrame: () => void;
};

const mainButton = 0;

/** Точка холста в координатах камеры: от -1 до 1 по обеим осям. */
function toCameraPoint(canvas: HTMLCanvasElement, { x, y }: ScreenPoint): Vector2 {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  return new Vector2(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2);
}

const pointOf = ({ clientX, clientY }: PointerEvent): ScreenPoint => ({ x: clientX, y: clientY });

type PointerEventName =
  "pointerdown" | "pointermove" | "pointerup" | "pointercancel" | "pointerleave";

/** Подписывает холст на события указателя. Возвращённая функция отписывает. */
function listen(
  canvas: HTMLCanvasElement,
  handlers: Record<PointerEventName, (event: PointerEvent) => void>,
) {
  const stop = new AbortController();
  for (const [name, handle] of Object.entries(handlers)) {
    canvas.addEventListener(name as PointerEventName, handle, { signal: stop.signal });
  }
  return () => stop.abort();
}

/** Следит за указателем над холстом: какой предмет обвести и по какому щёлкнули. */
export function followPointer(settings: PointingSettings) {
  const { canvas, camera, pick, isInHall, outline, choose, askFrame } = settings;
  const click = createThingClick();
  const choice = createThingChoice();
  let hovered: ScreenPoint | undefined;
  /** Мог ли под указателем оказаться другой предмет с прошлого кадра. */
  let isMoved = false;

  const pickAt = (point: ScreenPoint) => pick({ camera, point: toCameraPoint(canvas, point) });

  /** Обводит нужный предмет. Вызывается перед каждым кадром, но луч пускает, только если что-то сдвинулось. */
  function refresh() {
    if (isMoved) choice.pointAt(hovered && pickAt(hovered));
    isMoved = false;
    const outlined = choice.outlined(isInHall);
    outline(outlined);
    canvas.style.cursor = outlined && choice.isPointed(outlined) ? "pointer" : "";
  }

  function hover(point: ScreenPoint | undefined) {
    hovered = point;
    isMoved = true;
    askFrame();
  }

  function press(event: PointerEvent) {
    const point = pointOf(event);
    const isMainButton = event.isPrimary && event.button === mainButton;
    click.press({ point, thing: pickAt(point), isMainButton });
  }

  function move(event: PointerEvent) {
    const point = pointOf(event);
    click.move(point);
    hover(point);
  }

  function release(event: PointerEvent) {
    const chosen = click.release(pointOf(event));
    if (chosen) choose(chosen);
  }

  const stop = listen(canvas, {
    pointerdown: press,
    pointermove: move,
    pointerup: release,
    pointercancel: click.cancel,
    pointerleave: () => hover(undefined),
  });

  function focusOn(thing: HallThing | undefined) {
    choice.focusOn(thing);
    askFrame();
  }

  function noticeWindow(isOpen: boolean) {
    choice.noticeWindow(isOpen);
    askFrame();
  }

  /** Камера сдвинулась, и под указателем теперь другое место зала. */
  function noticeCamera() {
    isMoved = true;
  }

  return { refresh, noticeCamera, focusOn, noticeWindow, stop };
}
