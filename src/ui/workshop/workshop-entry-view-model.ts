import { useTranslation } from "react-i18next";
import type { Factory } from "../../observation/contract.ts";
import type { Pipelines } from "../../observation/pipeline-contract.ts";
import type { SceneAccess } from "../../scene/scene-access.ts";
import { PageAddress } from "../page-addresses.ts";
import { checkReadiness, type WorkshopObstacle } from "./workshop-obstacle.ts";

export type WorkshopEntryModel = {
  text: string;
  /** Войти нельзя, пока есть препятствие. */
  enter: (() => void) | undefined;
  obstacle: WorkshopObstacle | undefined;
  settings: { text: string; address: string; open: () => void };
};

type WorkshopEntrySettings = {
  /** Фабрики нет, если на странице ни одна не открыта. */
  factory: Factory | undefined;
  pipelines: Pipelines | undefined;
  scene: SceneAccess;
  enterWorkshop: (factory: Factory) => void;
  openSettings: () => void;
};

// Requirement: ui/workshop-entry / Кнопка входа в цех
export function useWorkshopEntry(settings: WorkshopEntrySettings): WorkshopEntryModel | undefined {
  const { factory, pipelines, scene, enterWorkshop, openSettings } = settings;
  const { t } = useTranslation();
  if (!factory) return undefined;
  const readiness = checkReadiness({ factory, pipelines, canDraw: scene.canDraw(), t });
  const obstacle = "obstacle" in readiness ? readiness.obstacle : undefined;
  return {
    text: t("workshop.enter"),
    enter: obstacle ? undefined : () => enterWorkshop(factory),
    obstacle,
    settings: {
      text: t("workshop.obstacle.openSettings"),
      address: PageAddress.settings,
      open: openSettings,
    },
  };
}
