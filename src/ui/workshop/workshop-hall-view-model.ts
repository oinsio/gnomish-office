import type { RefCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Factory } from "../../observation/contract.ts";
import type { LabelPoint, SceneAccess } from "../../scene/scene-access.ts";
import { translateSetText } from "../interface-texts.ts";
import { useKeptView } from "./kept-view.ts";
import { SceneState, useOpenedScene } from "./opened-scene.ts";
import { findSituation, type TaskNews } from "./shown-situation.ts";
import { useStaging } from "./shown-staging.ts";
import { useSteady } from "./steady-value.ts";
import { describeNotices, describeTasks } from "./task-lines.ts";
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
        /** Задачи и гномы словами. Их нет, если состояние фабрики не позволяет их показывать. */
        tasks: { title: string; lines: string[] };
        /** Строки поверх цеха о том, чего в нём не показать. */
        notices: string[];
        sign: { phrase: string; status: string } | undefined;
      }
    | undefined;
};

type WorkshopHallSettings = OrderSettings & TaskNews & { factory: Factory; scene: SceneAccess };

// Requirement: scene/workshop-hall / Модели не загрузились
/** Зал открытого цеха: сцена, подписи участков и описание словами. */
export function useWorkshopHall(settings: WorkshopHallSettings): WorkshopHallModel {
  const { factory, scene: access, look, modelSet } = settings;
  const { t, i18n } = useTranslation();
  const order = useSceneOrder(settings);
  const { hall } = order.plan;
  const situation = useSteady(findSituation(settings, factory, settings.known.pipeline));
  const staging = useStaging(situation, order.plan);
  const { initial, isOverview, keep } = useKeptView(factory, hall);
  const { place, opened, labelPoints } = useOpenedScene({
    access,
    order,
    staging,
    view: initial,
    keepView: (view) => keep(view, hall),
    chance: settings.chance,
  });

  const setName = translateSetText(i18n, modelSet.code, "name");
  const description = describeWorkshop(order, { setName, accentColor: look["accent-color"] }, t);
  return {
    place,
    waitingText: opened.state === SceneState.loading ? t("workshop.opening") : undefined,
    failureText: opened.state === SceneState.failed ? t("workshop.obstacle.noModels") : undefined,
    shown:
      opened.state === SceneState.shown
        ? {
            labels: description.stations.map((text, index) => ({
              text,
              point: labelPoints[index],
            })),
            overview: {
              text: t("workshop.overview"),
              isShown: isOverview,
              show: opened.scene.showOverview,
            },
            description,
            tasks: {
              title: t("workshop.task.list"),
              lines: situation && staging ? describeTasks({ situation, staging }, t) : [],
            },
            notices: situation ? describeNotices(situation, t) : [],
            sign: order.sign,
          }
        : undefined,
  };
}
