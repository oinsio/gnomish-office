import type { TFunction } from "i18next";
import { type Factory, Knowledge } from "../../observation/contract.ts";
import type { PipelineKnowledge, Pipelines } from "../../observation/pipeline-contract.ts";
import { findPipelineKnowledge } from "../factory-pipeline/pipeline-knowledge.ts";
import { describePipelineTrouble } from "../factory-pipeline/pipeline-trouble-text.ts";

/** Почему в цех не войти. */
export type WorkshopObstacle = {
  title: string | undefined;
  text: string;
  /** Помогут ли настройки. */
  isFixedInSettings: boolean;
};

export type KnownPipeline = Extract<PipelineKnowledge, { state: "known" }>;

/** Цех можно построить по известному конвейеру или нельзя, и тогда названа причина. */
type WorkshopReadiness =
  | { ready: KnownPipeline; obstacle?: undefined }
  | { ready?: undefined; obstacle: WorkshopObstacle };

/** Препятствие, которое настройками не убрать. */
export const unfixableObstacle = (text: string): WorkshopObstacle => ({
  title: undefined,
  text,
  isFixedInSettings: false,
});

type Circumstances = {
  factory: Factory;
  /** Конвейеров нет, пока приложение ничего о них не прислало. */
  pipelines: Pipelines | undefined;
  canDraw: boolean;
  t: TFunction;
};

// Requirement: ui/workshop-entry / Вход недоступен
// Requirement: ui/workshop-entry / Браузер без трёхмерной графики
/** Можно ли войти в цех. Причина в браузере названа первой, потому что настройками её не исправить. */
export function checkReadiness(circumstances: Circumstances): WorkshopReadiness {
  const { factory, pipelines, canDraw, t } = circumstances;
  if (!canDraw) return { obstacle: unfixableObstacle(t("workshop.obstacle.noGraphics")) };
  const knowledge = findPipelineKnowledge(pipelines, factory);
  switch (knowledge.state) {
    case Knowledge.known:
      return { ready: knowledge };
    case Knowledge.notYet:
      return { obstacle: unfixableObstacle(t("pipeline.notYet")) };
    case Knowledge.unknown:
      return {
        obstacle: {
          title: t("workshop.obstacle.title"),
          text: describePipelineTrouble(knowledge.trouble, factory, t),
          isFixedInSettings: true,
        },
      };
  }
}
