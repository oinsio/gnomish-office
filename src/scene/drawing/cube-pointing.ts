import { type PerspectiveCamera, Vector2 } from "three";
import { createCubeChoice, createCubeClick, type ScreenPoint } from "../cube-choice.ts";
import type { Look } from "./cube-picking.ts";

type PointingSettings = {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  /** Задача куба, который видно в этой точке. */
  pick: (look: Look) => string | undefined;
  /** Задачи, кубы которых сейчас в зале. */
  cubesInHall: () => ReadonlySet<string>;
  outline: (taskNumber: string | undefined) => void;
  /** Человек выбрал задачу щелчком. */
  choose: (taskNumber: string) => void;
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

/** Следит за указателем над холстом: какой куб обвести и по какому щёлкнули. */
export function followPointer(settings: PointingSettings) {
  const { canvas, camera, pick, cubesInHall, outline, choose, askFrame } = settings;
  const click = createCubeClick();
  const choice = createCubeChoice();
  let hovered: ScreenPoint | undefined;
  /** Мог ли под указателем оказаться другой куб с прошлого кадра. */
  let isMoved = false;

  const pickAt = (point: ScreenPoint) => pick({ camera, point: toCameraPoint(canvas, point) });

  /** Обводит нужный куб. Вызывается перед каждым кадром, но луч пускает, только если что-то сдвинулось. */
  function refresh() {
    if (isMoved) choice.pointAt(hovered && pickAt(hovered));
    isMoved = false;
    const outlined = choice.outlined(cubesInHall());
    outline(outlined);
    canvas.style.cursor = outlined !== undefined && choice.isPointed(outlined) ? "pointer" : "";
  }

  function hover(point: ScreenPoint | undefined) {
    hovered = point;
    isMoved = true;
    askFrame();
  }

  function press(event: PointerEvent) {
    const point = pointOf(event);
    const isMainButton = event.isPrimary && event.button === mainButton;
    click.press({ point, cube: pickAt(point), isMainButton });
  }

  function move(event: PointerEvent) {
    const point = pointOf(event);
    click.move(point);
    hover(point);
  }

  function release(event: PointerEvent) {
    const chosen = click.release(pointOf(event));
    if (chosen !== undefined) choose(chosen);
  }

  const stop = listen(canvas, {
    pointerdown: press,
    pointermove: move,
    pointerup: release,
    pointercancel: click.cancel,
    pointerleave: () => hover(undefined),
  });

  function focusOn(taskNumber: string | undefined) {
    choice.focusOn(taskNumber);
    askFrame();
  }

  function noticeCard(isOpen: boolean) {
    choice.noticeCard(isOpen);
    askFrame();
  }

  /** Камера сдвинулась, и под указателем теперь другое место зала. */
  function noticeCamera() {
    isMoved = true;
  }

  return { refresh, noticeCamera, focusOn, noticeCard, stop };
}
