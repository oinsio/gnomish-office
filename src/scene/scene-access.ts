import type { Chance } from "../shared/chance.ts";
import type { CameraView } from "./camera-view.ts";
import type { SceneOrder } from "./scene-order.ts";
import type { HallThing } from "./thing-choice.ts";
import type { Staging } from "./workshop-staging.ts";

/** Что сцена сообщает странице. */
type SceneEvents = {
  /** Вид на цех сменился. Пока камера показывает обзор, вида нет. */
  keepView: (view: CameraView | undefined) => void;
  /** Человек щёлкнул по кубу или по подписи участка. */
  choose: (thing: HallThing) => void;
  /** Обведён другой предмет зала, или обводка пропала. */
  noticeOutline: (thing: HallThing | undefined) => void;
};

export type SceneOpening = {
  /** Элемент страницы, который сцена заполнит целиком. */
  place: HTMLElement;
  order: SceneOrder;
  /** Кубы и гномы. `null`, если в цехе их сейчас нет. */
  staging: Staging | null;
  /** Вид, с которого начать. Без него сцена начинает с обзора. */
  view: CameraView | undefined;
  /** Случай от нуля до единицы. По нему гномы выбирают движения. */
  chance: Chance;
  events: SceneEvents;
};

/** Открытая сцена. */
export type WorkshopScene = {
  update: (order: SceneOrder, staging: Staging | null) => void;
  showOverview: () => void;
  /** Выбор с клавиатуры встал на строку задачи или на кнопку участка или ушёл с них. */
  focusOn: (thing: HallThing | undefined) => void;
  /** Окно поверх зала открылось или закрылось. Пока оно открыто, обводки в цехе нет. */
  noticeWindow: (isOpen: boolean) => void;
  close: () => void;
};

/** Доступ к сцене. Тест подставляет свою, потому что без браузера рисовать не на чем. */
export type SceneAccess = {
  canDraw: () => boolean;
  /** Отказывает, если модели не загрузились. */
  open: (opening: SceneOpening) => Promise<WorkshopScene>;
};

/** На этом рисует Three.js. */
const graphicsKind = "webgl2";
const releaseName = "WEBGL_lose_context";

let isDrawable: boolean | undefined;

/** Умеет ли браузер рисовать трёхмерную графику. Страница узнаёт это один раз. */
function canDraw(): boolean {
  if (isDrawable === undefined) {
    const context = document.createElement("canvas").getContext(graphicsKind);
    isDrawable = context !== null;
    // Число таких холстов на странице ограничено, поэтому пробный сразу освобождаем.
    context?.getExtension(releaseName)?.loseContext();
  }
  return isDrawable;
}

/** Настоящая сцена. Рисование весит много, поэтому браузер загружает его только при входе в цех. */
export const browserScene: SceneAccess = {
  canDraw,
  open: async (opening) => {
    const { openWorkshopScene } = await import("./drawing/workshop-scene.ts");
    return openWorkshopScene(opening);
  },
};
