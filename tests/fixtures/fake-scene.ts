import type { CameraView } from "../../src/scene/camera-view.ts";
import type { SceneAccess, SceneOpening, WorkshopScene } from "../../src/scene/scene-access.ts";
import type { SceneOrder } from "../../src/scene/scene-order.ts";

/** Сцена, которая ничего не рисует и запоминает, о чём её просили. */
export function createFakeScene() {
  const orders: SceneOrder[] = [];
  const views: (CameraView | undefined)[] = [];
  const opened: SceneOpening[] = [];
  let openCount = 0;

  async function open(opening: SceneOpening): Promise<WorkshopScene> {
    opened.push(opening);
    orders.push(opening.order);
    views.push(opening.view);
    openCount += 1;
    return {
      update: (order) => orders.push(order),
      showOverview: () => opening.events.keepView(undefined),
      close: () => {
        openCount -= 1;
      },
    };
  }

  const access: SceneAccess = { canDraw: () => true, open };
  return {
    access,
    /** Заказы по порядку. Последний говорит, что показано сейчас. */
    orders,
    /** С каких видов сцена начинала. */
    views,
    /** Человек сдвинул камеру. */
    move: (view: CameraView) => opened.at(-1)?.events.keepView(view),
    openCount: () => openCount,
  };
}
