import { useState } from "react";
import type { Factory } from "../../observation/contract.ts";
import type { StageLaws } from "../../observation/law-contract.ts";
import type { OfficeRequests } from "../office-requests.ts";
import type { KnownPipeline } from "../workshop/workshop-obstacle.ts";
import { nothingUnfolded, toggle, toggleEverything } from "./folding.ts";
import { useOpenedFiles } from "./opened-files.ts";
import { listLawFiles, useStageTexts } from "./stage-texts.ts";

/** Этап, окно которого открыл человек. */
export type ChosenStage = {
  factory: Factory;
  stage: string;
  /** Последний известный конвейер фабрики. */
  known: KnownPipeline;
  laws: StageLaws | undefined;
  requests: Pick<OfficeRequests, "showStage" | "readLawFile">;
};

const placeOf = (stage: string, { pipeline }: KnownPipeline) =>
  pipeline.stages.findIndex(({ name }) => name === stage);

// Requirement: ui/stage-window / Разделы свёрнуты и разворачиваются
// Requirement: ui/stage-window / Окно помнит развёрнутое
// Requirement: ui/stage-window / Новый коммит при открытом окне
/** Окно показывает тот закон, что был при открытии, пока человек не попросит новый. */
export function useStageWindow({ factory, stage: name, known, laws, requests }: ChosenStage) {
  const [law, setLaw] = useState(known);
  const [unfolded, setUnfolded] = useState(nothingUnfolded);
  const { commit } = law;
  const place = placeOf(name, law);
  const stage = law.pipeline.stages[place];
  const shown = { factory, stage: name, commit, files: stage ? listLawFiles(stage) : [] };
  const findText = useStageTexts(shown, laws, requests.showStage);
  const files = useOpenedFiles(factory, commit, requests.readLawFile);

  function showNewLaw() {
    files.closeAll();
    setLaw(known);
  }

  return {
    law,
    place,
    stage,
    findText,
    files,
    /** Закон, который сменил показанный. */
    newLaw:
      known.commit === commit
        ? undefined
        : { hasStage: placeOf(name, known) >= 0, show: showNewLaw },
    unfolded,
    toggle: (id: string) => setUnfolded((before) => toggle(before, id)),
    toggleEverything: (all: readonly string[]) =>
      setUnfolded((before) => toggleEverything(before, all)),
  };
}
