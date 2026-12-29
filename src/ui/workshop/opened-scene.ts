import { type RefCallback, useEffect, useEffectEvent, useState } from "react";
import type { CameraView } from "../../scene/camera-view.ts";
import type { SceneAccess, WorkshopScene } from "../../scene/scene-access.ts";
import type { SceneOrder } from "../../scene/scene-order.ts";
import type { HallThing } from "../../scene/thing-choice.ts";
import type { Staging } from "../../scene/workshop-staging.ts";
import type { Chance } from "../../shared/chance.ts";
import type { ValueOf } from "../../shared/named-values.ts";

/** Чем кончилась загрузка моделей и кончилась ли она. */
export const SceneState = { loading: "loading", shown: "shown", failed: "failed" } as const;
type SceneState = ValueOf<typeof SceneState>;

type OpenedScene =
  | { state: Exclude<SceneState, typeof SceneState.shown> }
  | { state: typeof SceneState.shown; scene: WorkshopScene };

type SceneSettings = {
  access: SceneAccess;
  order: SceneOrder;
  /** `null`, если задач и гномов в цехе нет. */
  staging: Staging | null;
  /** Вид, с которого начать. Без него сцена начинает с обзора. */
  view: CameraView | undefined;
  keepView: (view: CameraView | undefined) => void;
  chance: Chance;
  choose: (thing: HallThing) => void;
  isWindowOpen: boolean;
};

type SceneOnPage = {
  /** Элемент страницы, который заполняет сцена. Пока он на странице, сцена открыта. */
  place: RefCallback<HTMLElement>;
  opened: OpenedScene;
  /** Обведённый предмет зала. */
  outlined: HallThing | undefined;
};

// Requirement: scene/workshop-hall / Перестройка зала
/** Открывает сцену в элементе страницы, передаёт ей каждый новый заказ и закрывает её. */
export function useOpenedScene(settings: SceneSettings): SceneOnPage {
  const { access, order, staging, view, keepView, isWindowOpen } = settings;
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [opened, setOpened] = useState<OpenedScene>({ state: SceneState.loading });
  const [outlined, setOutlined] = useState<HallThing>();

  const keepLatest = useEffectEvent(keepView);
  const chooseLatest = useEffectEvent(settings.choose);
  const open = useEffectEvent((element: HTMLElement) => {
    const events = {
      keepView: keepLatest,
      choose: chooseLatest,
      noticeOutline: setOutlined,
    };
    return access.open({ place: element, order, staging, view, chance: settings.chance, events });
  });
  useEffect(() => {
    if (!place) return;
    let isLeft = false;
    let scene: WorkshopScene | undefined;
    open(place).then(
      (ready) => {
        // Человек вышел раньше, чем модели загрузились.
        if (isLeft) return ready.close();
        scene = ready;
        setOpened({ state: SceneState.shown, scene });
      },
      () => {
        if (!isLeft) setOpened({ state: SceneState.failed });
      },
    );
    return () => {
      isLeft = true;
      scene?.close();
    };
  }, [place]);

  const scene = opened.state === SceneState.shown ? opened.scene : undefined;
  useEffect(() => {
    scene?.update(order, staging);
  }, [scene, order, staging]);
  useEffect(() => {
    scene?.noticeWindow(isWindowOpen);
  }, [scene, isWindowOpen]);

  return { place: setPlace, opened, outlined };
}
