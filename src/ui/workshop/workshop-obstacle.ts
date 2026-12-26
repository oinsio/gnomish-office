import type { TFunction } from "i18next";
import { type Factory, isSameFactory, Knowledge } from "../../observation/contract.ts";
import type { PipelineKnowledge, Pipelines } from "../../observation/pipeline-contract.ts";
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
export type WorkshopReadiness = { ready: KnownPipeline } | { obstacle: WorkshopObstacle };

const because = (text: string): WorkshopReadiness => ({
  obstacle: { title: undefined, text, isFixedInSettings: false },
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
  if (!canDraw) return because(t("workshop.obstacle.noGraphics"));
  const knowledge = pipelines?.factories.find((known) => isSameFactory(known.factory, factory))
    ?.knowledge ?? { state: Knowledge.notYet };
  switch (knowledge.state) {
    case Knowledge.known:
      return { ready: knowledge };
    case Knowledge.notYet:
      return because(t("pipeline.notYet"));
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
