import { useState } from "react";
import { type Factory, isSameFactory, Knowledge } from "../../observation/contract.ts";
import {
  type PipelineKnowledge,
  type Pipelines,
  PipelineTrouble,
} from "../../observation/pipeline-contract.ts";
import { type Clock, Temporal } from "../../shared/clock.ts";
import { describeDay, useWording, type Wording } from "../wording.ts";
import { describePipelineTrouble, isAboutClone } from "./pipeline-trouble-text.ts";
import { type ListedStage, listStage } from "./stage-texts.ts";

export type { ListedCheck, ListedStage } from "./stage-texts.ts";

/** По стольким знакам коммит узнают в Git. */
const shortCommitLength = 7;

type FactoryPipelineSettings = {
  factory: Factory;
  /** Конвейеров нет, пока приложение ничего о них не прислало. */
  pipelines: Pipelines | undefined;
  clock: Clock;
};

type StagesLine = {
  countText: string;
  commitText: string;
  isExpanded: boolean;
  toggle: () => void;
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

function describeKnown(
  { pipeline, commit, committedAt }: Extract<PipelineKnowledge, { state: "known" }>,
  wording: Wording,
) {
  const { t } = wording;
  return {
    countText: t("pipeline.count", { count: pipeline.stages.length }),
    commitText: t("pipeline.commit", {
      commit: commit.slice(0, shortCommitLength),
      date: describeDay(Temporal.Instant.from(committedAt), wording),
    }),
  };
}

// Requirement: ui/factory-pipeline / Строка об этапах
// Requirement: ui/factory-pipeline / Список этапов свёрнут и разворачивается
// Requirement: ui/factory-pipeline / Этапы неизвестны
// Requirement: ui/factory-pipeline / Тексты конвейера не переводятся
/** Этапы одной фабрики. Развёрнут ли список, помнит только открытая страница. */
export function useFactoryPipeline(settings: FactoryPipelineSettings): FactoryPipelineModel {
  const { factory, pipelines, clock } = settings;
  const wording = useWording(clock);
  const [isExpanded, setIsExpanded] = useState(false);
  const knowledge = pipelines?.factories.find((known) => isSameFactory(known.factory, factory))
    ?.knowledge ?? { state: Knowledge.notYet };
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
      return {
        ...nothing,
        line: { ...describeKnown(knowledge, wording), isExpanded, toggle },
        stages: isExpanded
          ? stages.map((stage, place) => listStage(stage, place, wording.t))
          : undefined,
      };
    }
  }
}
