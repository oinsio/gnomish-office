import { useState } from "react";
import { type Factory, Knowledge } from "../../observation/contract.ts";
import type { StageLaws } from "../../observation/law-contract.ts";
import type { Stage } from "../../workshop/pipeline.ts";
import type { CardTask } from "../hall-window/opened-window.ts";
import type { OfficeRequests } from "../office-requests.ts";
import type { KnownPipeline } from "../workshop/workshop-obstacle.ts";
import { keepChoice, useChosenRow } from "./chosen-row.ts";
import { nothingUnfolded, toggle, toggleEverything } from "./folding.ts";
import { type LawStageAnswer, useLawStage } from "./law-stage.ts";
import { useOpenedFiles } from "./opened-files.ts";
import { listLawFiles, useStageTexts } from "./stage-texts.ts";
import { useWindowTabs } from "./window-tabs.ts";
import { useLawSwitch, type WorkshopTasks } from "./workshop-laws.ts";

/** Этап, окно которого открыл человек. */
export type ChosenStage = {
  factory: Factory;
  stage: string;
  /** Последний известный конвейер фабрики. */
  known: KnownPipeline;
  laws: StageLaws | undefined;
  /** Задачи цеха и их законы. Их нет, когда окно открыто со страницы настроек. */
  workshop?: WorkshopTasks;
  /** Задача, из карточки которой открыто окно. Окно открывается на законе её последнего подхода. */
  fromCard?: CardTask | undefined;
  requests: Pick<
    OfficeRequests,
    "showStage" | "readLawFile" | "showLawSwitch" | "readLawStage" | "readSharedInstructions"
  >;
};

const placeOf = (stage: string, { pipeline }: KnownPipeline) =>
  pipeline.stages.findIndex(({ name }) => name === stage);

/** Этап из ответа приложения. Его нет, пока ответа нет, при отказе и когда этапа в коммите нет. */
const stageIn = (answer: LawStageAnswer): Stage | undefined =>
  answer && "state" in answer && answer.state === Knowledge.known
    ? (answer.stage ?? undefined)
    : undefined;

// Requirement: ui/stage-window / Разделы свёрнуты и разворачиваются
// Requirement: ui/stage-window / Окно помнит развёрнутое
// Requirement: ui/stage-window / Новый коммит при открытом окне
// Requirement: ui/stage-window / Выбор строки переключателя
/**
 * Окно показывает закон одной строки. Закон для новых задач остаётся тем, что был при открытии,
 * пока человек не попросит новый. Пока выбрана строка задач, первая строка называет новый.
 */
export function useStageWindow({ factory, stage: name, known, ...settings }: ChosenStage) {
  const { laws, workshop, fromCard, requests } = settings;
  const [law, setLaw] = useState(known);
  const row = useChosenRow(fromCard !== undefined);
  const { chosen } = row;
  const [unfolded, setUnfolded] = useState(nothingUnfolded);
  const forNewTasks = chosen === undefined ? law : known;
  const { showLawSwitch } = requests;
  const lawSwitch = useLawSwitch({
    factory,
    known,
    forNewTasks,
    workshop,
    fromCard,
    showLawSwitch,
  });
  const commit = chosen ?? law.commit;
  const comparedTo = known.commit;
  const asked = chosen === undefined ? undefined : { factory, commit, stage: name, comparedTo };
  const taskLaw = useLawStage(asked, requests.readLawStage);
  const place = placeOf(name, forNewTasks);
  const stage = chosen === undefined ? law.pipeline.stages[place] : stageIn(taskLaw);
  const shown = { factory, stage: name, commit, files: stage ? listLawFiles(stage) : [] };
  const findText = useStageTexts(shown, laws, requests.showStage);
  const files = useOpenedFiles(factory, commit, requests.readLawFile);
  const tabs = useWindowTabs(factory, commit, requests.readSharedInstructions);

  /** Показывает закон строки. Без коммита это строка для новых задач с её последним коммитом. */
  function show(next: string | undefined) {
    files.closeAll();
    row.choose(next);
    setLaw(known);
  }

  const ownChoice = row.findOwnChoice(lawSwitch, forNewTasks.commit);
  if (ownChoice !== keepChoice) show(ownChoice);

  return {
    law: forNewTasks,
    place,
    stage,
    findText,
    files,
    tabs,
    lawSwitch,
    /** Коммит выбранной строки задач и что приложение ответило о его этапе. */
    taskLaw: chosen === undefined ? undefined : { commit: chosen, answer: taskLaw },
    /** Браузер не сообщает о выборе уже выбранной строки, поэтому повторного чтения нет. */
    choose: show,
    /** Закон, который сменил показанный. */
    newLaw:
      known.commit === forNewTasks.commit
        ? undefined
        : { hasStage: placeOf(name, known) >= 0, show: () => show(undefined) },
    unfolded,
    toggle: (id: string) => setUnfolded((before) => toggle(before, id)),
    toggleEverything: (all: readonly string[]) =>
      setUnfolded((before) => toggleEverything(before, all)),
  };
}
