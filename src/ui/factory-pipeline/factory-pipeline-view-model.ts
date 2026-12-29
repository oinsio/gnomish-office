import { useState } from "react";
import { type Factory, Knowledge } from "../../observation/contract.ts";
import {
  type PipelineKnowledge,
  type Pipelines,
  PipelineTrouble,
} from "../../observation/pipeline-contract.ts";
import type { Clock } from "../../shared/clock.ts";
import { describeCommit, useWording, type Wording } from "../wording.ts";
import { findPipelineKnowledge } from "./pipeline-knowledge.ts";
import { describePipelineTrouble, isAboutClone } from "./pipeline-trouble-text.ts";
import { type ListedStage, listStage, type StageWindowAccess } from "./stage-texts.ts";

export type { ListedCheck, ListedStage } from "./stage-texts.ts";

type FactoryPipelineSettings = {
  factory: Factory;
  /** Конвейеров нет, пока приложение ничего о них не прислало. */
  pipelines: Pipelines | undefined;
  clock: Clock;
  stageWindow: StageWindowAccess;
};

type StagesLine = {
  countText: string;
  commitText: string;
  isExpanded: boolean;
  toggle: () => void;
  /** Окно этапа закрыли, а этого этапа в списке уже нет. Выбор с клавиатуры встаёт на строку. */
  isFocusWanted: boolean;
};

export type FactoryPipelineModel = {
  notYetText: string | undefined;
  /** Почему этапы неизвестны. */
  unknown:
    | { title: string; reasonText: string | undefined; gitMessage: string | undefined }
    | undefined;
  line: StagesLine | undefined;
  /** Этапы видны, только если список развёрнут. */
  stages: ListedStage[] | undefined;
};

const nothing: FactoryPipelineModel = {
  notYetText: undefined,
  unknown: undefined,
  line: undefined,
  stages: undefined,
};

const describeUnknown = (trouble: PipelineTrouble, factory: Factory, { t }: Wording) => ({
  title: t("pipeline.unknown"),
  reasonText: isAboutClone(trouble) ? undefined : describePipelineTrouble(trouble, factory, t),
  gitMessage: (trouble.reason === PipelineTrouble.gitFailed && trouble.message) || undefined,
});

function describeKnown(known: Extract<PipelineKnowledge, { state: "known" }>, wording: Wording) {
  const { t } = wording;
  return {
    countText: t("pipeline.count", { count: known.pipeline.stages.length }),
    commitText: describeCommit(known, wording),
  };
}

// Requirement: ui/factory-pipeline / Строка об этапах
// Requirement: ui/factory-pipeline / Список этапов свёрнут и разворачивается
// Requirement: ui/factory-pipeline / Этапы неизвестны
// Requirement: ui/factory-pipeline / Тексты конвейера не переводятся
// Requirement: ui/stage-window / Возврат выбора на этап в списке
/** Этапы одной фабрики. Развёрнут ли список, помнит только открытая страница. */
export function useFactoryPipeline(settings: FactoryPipelineSettings): FactoryPipelineModel {
  const { factory, pipelines, clock, stageWindow } = settings;
  const wording = useWording(clock);
  const [isExpanded, setIsExpanded] = useState(false);
  const knowledge = findPipelineKnowledge(pipelines, factory);
  // Список, который пропал, потом появляется свёрнутым.
  if (isExpanded && knowledge.state !== Knowledge.known) setIsExpanded(false);

  switch (knowledge.state) {
    case Knowledge.notYet:
      return { ...nothing, notYetText: wording.t("pipeline.notYet") };
    case Knowledge.unknown:
      return { ...nothing, unknown: describeUnknown(knowledge.trouble, factory, wording) };
    case Knowledge.known: {
      const toggle = () => setIsExpanded(!isExpanded);
      const { stages } = knowledge.pipeline;
      const { closedStage } = stageWindow;
      const isFocusWanted =
        closedStage !== undefined && stages.every(({ name }) => name !== closedStage);
      return {
        ...nothing,
        line: { ...describeKnown(knowledge, wording), isExpanded, toggle, isFocusWanted },
        stages: isExpanded
          ? stages.map((stage, place) => listStage(stage, place, { t: wording.t, stageWindow }))
          : undefined,
      };
    }
  }
}
