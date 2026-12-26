import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { type Factory, type FactoryList, isSameFactory } from "../../observation/contract.ts";
import type { Pipelines } from "../../observation/pipeline-contract.ts";
import type { SceneAccess } from "../../scene/scene-access.ts";
import { describeFactory } from "../factory-names.ts";
import type { OfficeRequests } from "../office-requests.ts";
import { checkReadiness, type KnownPipeline, type WorkshopObstacle } from "./workshop-obstacle.ts";

export type WorkshopPageModel = {
  /** Имени нет, если такой фабрики нет среди найденных. */
  title: string | undefined;
  obstacle: WorkshopObstacle | undefined;
  leave: { text: string; act: () => void };
  /** Фабрика и её конвейер, если цех можно построить. */
  ready: { factory: Factory; known: KnownPipeline } | undefined;
};

type WorkshopPageSettings = {
  /** Фабрика из адреса. Её нет, если адрес записан с ошибкой. */
  factory: Factory | undefined;
  /** Списка нет, пока приложение ничего не прислало. */
  list: FactoryList | undefined;
  pipelines: Pipelines | undefined;
  scene: SceneAccess;
  requests: Pick<OfficeRequests, "showFactory">;
  chooseFactory: (factory: Factory) => void;
  leave: () => void;
};

// Requirement: ui/workshop-entry / Цех, который нельзя построить
// Requirement: ui/workshop-entry / Выход из цеха
export function useWorkshopPage(settings: WorkshopPageSettings): WorkshopPageModel {
  const { factory, list, pipelines, scene, requests, chooseFactory, leave } = settings;
  const { showFactory } = requests;
  const { t } = useTranslation();
  const isFound =
    factory !== undefined && list?.factories.some((found) => isSameFactory(found, factory));
  const opened = isFound ? factory : undefined;
  useEffect(() => {
    showFactory(opened);
    if (opened) chooseFactory(opened);
  }, [opened, showFactory, chooseFactory]);

  const shared = { leave: { text: t("workshop.leave"), act: leave } };
  if (!opened) {
    const text = t("workshop.obstacle.noFactory");
    const obstacle = { title: undefined, text, isFixedInSettings: false };
    return { ...shared, title: undefined, obstacle: list && obstacle, ready: undefined };
  }
  const readiness = checkReadiness({ factory: opened, pipelines, canDraw: scene.canDraw(), t });
  return {
    ...shared,
    title: describeFactory(opened),
    obstacle: "obstacle" in readiness ? readiness.obstacle : undefined,
    ready: "ready" in readiness ? { factory: opened, known: readiness.ready } : undefined,
  };
}
