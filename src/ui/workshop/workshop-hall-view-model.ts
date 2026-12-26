import { type RefCallback, useEffect, useEffectEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Factory } from "../../observation/contract.ts";
import type { LabelPoint, SceneAccess, WorkshopScene } from "../../scene/scene-access.ts";
import { translateSetText } from "../interface-texts.ts";
import { useKeptView } from "./kept-view.ts";
import { describeWorkshop, type WorkshopDescription } from "./workshop-description.ts";
import { type OrderSettings, useSceneOrder } from "./workshop-order.ts";

export type WorkshopHallModel = {
  /** Элемент страницы, который заполняет сцена. */
  place: RefCallback<HTMLElement>;
  waitingText: string | undefined;
  failureText: string | undefined;
  /** Всё, что видно, когда сцена открыта. */
  shown:
    | {
        labels: { text: string; point: LabelPoint | undefined }[];
        overview: { text: string; isShown: boolean; show: () => void };
        description: WorkshopDescription;
        sign: { phrase: string; status: string } | undefined;
      }
    | undefined;
};

type WorkshopHallSettings = OrderSettings & { factory: Factory; scene: SceneAccess };

type Opened = { scene: WorkshopScene } | { isFailed: true } | undefined;

// Requirement: scene/workshop-hall / Перестройка зала
// Requirement: scene/workshop-hall / Модели не загрузились
/** Зал открытого цеха: сцена, подписи участков и описание словами. */
export function useWorkshopHall(settings: WorkshopHallSettings): WorkshopHallModel {
  const { factory, scene: access, look, modelSet } = settings;
  const { t, i18n } = useTranslation();
  const order = useSceneOrder(settings);
  const { hall } = order.plan;
  const keptView = useKeptView(factory, hall);
  const [place, setPlace] = useState<HTMLElement | null>(null);
  const [opened, setOpened] = useState<Opened>();
  const [points, setPoints] = useState<(LabelPoint | undefined)[]>([]);

  const keepView = useEffectEvent((view: Parameters<typeof keptView.keep>[0]) =>
    keptView.keep(view, hall),
  );
  const open = useEffectEvent((element: HTMLElement) => {
    const events = { placeLabels: setPoints, keepView };
    return access.open({ place: element, order, view: keptView.initial, events });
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
        setOpened({ scene });
      },
      () => {
        if (!isLeft) setOpened({ isFailed: true });
      },
    );
    return () => {
      isLeft = true;
      scene?.close();
    };
  }, [place]);

  const scene = opened && "scene" in opened ? opened.scene : undefined;
  useEffect(() => {
    scene?.update(order);
  }, [scene, order]);

  const setName = translateSetText(i18n, modelSet.code, "name");
  const description = describeWorkshop(order, { setName, accentColor: look["accent-color"] }, t);
  return {
    place: setPlace,
    waitingText: opened ? undefined : t("workshop.opening"),
    failureText: opened && !scene ? t("workshop.obstacle.noModels") : undefined,
    shown: scene && {
      labels: description.stations.map((text, index) => ({ text, point: points[index] })),
      overview: {
        text: t("workshop.overview"),
        isShown: keptView.isOverview,
        show: scene.showOverview,
      },
      description,
      sign: order.sign,
    },
  };
}
