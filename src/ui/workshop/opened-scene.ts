import { type RefCallback, useEffect, useEffectEvent, useState } from "react";
import type { CameraView } from "../../scene/camera-view.ts";
import type { LabelPoint, SceneAccess, WorkshopScene } from "../../scene/scene-access.ts";
import type { SceneOrder } from "../../scene/scene-order.ts";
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
  chooseTask: (taskNumber: string) => void;
  isCardOpen: boolean;
};

type SceneOnPage = {
  /** Элемент страницы, который заполняет сцена. Пока он на странице, сцена открыта. */
  place: RefCallback<HTMLElement>;
  opened: OpenedScene;
  /** Места подписей в порядке участков. */
  labelPoints: (LabelPoint | undefined)[];
};

// Requirement: scene/workshop-hall / Перестройка зала
/** Открывает сцену в элементе страницы, передаёт ей каждый новый заказ и закрывает её. */
export function useOpenedScene(settings: SceneSettings): SceneOnPage {
  const { access, order, staging, view, keepView, isCardOpen } = settings;
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [opened, setOpened] = useState<OpenedScene>({ state: SceneState.loading });
  const [labelPoints, setLabelPoints] = useState<(LabelPoint | undefined)[]>([]);

  const keepLatest = useEffectEvent(keepView);
  const chooseLatest = useEffectEvent(settings.chooseTask);
  const open = useEffectEvent((element: HTMLElement) => {
    const events = {
      placeLabels: setLabelPoints,
      keepView: keepLatest,
      chooseTask: chooseLatest,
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
    scene?.noticeCard(isCardOpen);
  }, [scene, isCardOpen]);

  return { place: setPlace, opened, labelPoints };
}
