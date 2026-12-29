import type { CameraView } from "../../src/scene/camera-view.ts";
import type { SceneAccess, SceneOpening, WorkshopScene } from "../../src/scene/scene-access.ts";
import type { SceneOrder } from "../../src/scene/scene-order.ts";
import type { HallThing } from "../../src/scene/thing-choice.ts";
import type { Staging } from "../../src/scene/workshop-staging.ts";

/** Сцена, которая ничего не рисует и запоминает, о чём её просили. */
export function createFakeScene() {
  const orders: SceneOrder[] = [];
  const stagings: (Staging | null)[] = [];
  const views: (CameraView | undefined)[] = [];
  const opened: SceneOpening[] = [];
  const focused: (HallThing | undefined)[] = [];
  const windows: boolean[] = [];
  let openCount = 0;

  async function open(opening: SceneOpening): Promise<WorkshopScene> {
    opened.push(opening);
    orders.push(opening.order);
    stagings.push(opening.staging);
    views.push(opening.view);
    openCount += 1;
    return {
      update: (order, staging) => {
        orders.push(order);
        stagings.push(staging);
      },
      showOverview: () => opening.events.keepView(undefined),
      focusOn: (thing) => focused.push(thing),
      noticeWindow: (isOpen) => windows.push(isOpen),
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
    /** Расстановки кубов и гномов в том же порядке. */
    stagings,
    /** С каких видов сцена начинала. */
    views,
    /** Человек сдвинул камеру. */
    move: (view: CameraView) => opened.at(-1)?.events.keepView(view),
    /** Человек щёлкнул по кубу. */
    clickCube: (taskNumber: string) =>
      opened.at(-1)?.events.choose({ kind: "cube", name: taskNumber }),
    /** Человек щёлкнул по подписи участка. */
    clickLabel: (stage: string) =>
      opened.at(-1)?.events.choose({ kind: "stationLabel", name: stage }),
    /** Сцена обвела этот предмет. */
    outline: (thing: HallThing | undefined) => opened.at(-1)?.events.noticeOutline(thing),
    /** На строках каких предметов по порядку стоял выбор с клавиатуры. */
    focused,
    /** Открыто ли окно поверх зала, по порядку перемен. */
    windows,
    openCount: () => openCount,
  };
}
