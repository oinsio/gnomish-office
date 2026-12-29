import type { TFunction } from "i18next";
import type { Clock } from "../../shared/clock.ts";
import { describeCommit, useWording } from "../wording.ts";
import { labelStation } from "../workshop/station-label.ts";
import { isEverythingUnfolded } from "./folding.ts";
import { describeLawSwitchModel, type LawSwitchModel } from "./law-switch-view-model.ts";
import { describeLawText } from "./law-text-view-model.ts";
import { describeOpenedFile, type OpenedFileModel } from "./opened-file-view-model.ts";
import { describeSections, type Fold, listFolds } from "./stage-sections-view-model.ts";
import { type ChosenStage, useStageWindow } from "./stage-window.ts";

/** Действие, которое человек запускает кнопкой. */
type WindowButton = { text: string; act: () => void };

export type StageWindowModel = {
  title: string;
  /** Как окно называет программа чтения с экрана. */
  label: string;
  close: WindowButton;
  /** Одна строка о законе. Её нет, когда вместо неё стоит переключатель. */
  law: { title: string; commit: string } | undefined;
  lawSwitch: LawSwitchModel;
  /** Слова о новом коммите. Кнопки нет, если показать новый закон нельзя. */
  newLaw: { text: string; missing: string | undefined; show: WindowButton | undefined } | undefined;
  /** Файл, открытый по ссылке. Пока он открыт, разделов не видно. */
  file: OpenedFileModel | undefined;
  /** Разворачивает или сворачивает всё сразу. */
  everything: WindowButton;
  sections: Fold[];
  folding: { isUnfolded: (id: string) => boolean; toggle: (id: string) => void };
};

export type StageWindowSettings = ChosenStage & { clock: Clock; close: () => void };

function describeNewLaw(
  newLaw: ReturnType<typeof useStageWindow>["newLaw"],
  t: TFunction,
): StageWindowModel["newLaw"] {
  if (!newLaw) return undefined;
  const text = t("stageWindow.newLaw.text");
  return newLaw.hasStage
    ? { text, missing: undefined, show: { text: t("stageWindow.newLaw.show"), act: newLaw.show } }
    : { text, missing: t("stageWindow.newLaw.noStage"), show: undefined };
}

// Requirement: ui/stage-window / Заголовок окна и коммит закона
// Requirement: ui/stage-window / Язык окна этапа
export function useStageWindowModel(settings: StageWindowSettings): StageWindowModel {
  const { clock, close, ...chosen } = settings;
  const wording = useWording(clock);
  const { t } = wording;
  const window = useStageWindow(chosen);
  const { law, stage, files, findText, unfolded, toggle, toggleEverything } = window;
  const lawTelling = { t, openFile: files.open };
  const describeText = (path: string) => describeLawText(path, findText(path), lawTelling);
  const sections = stage ? describeSections(stage, { t, describeText }) : [];
  const folds = listFolds(sections);
  const title = labelStation(chosen.stage, window.place);
  const lawSwitch = describeLawSwitchModel(window, chosen.stage, wording);
  const hasRows = lawSwitch.rows.length > 0;
  return {
    title,
    label: t("stageWindow.label", { station: title }),
    close: { text: t("stageWindow.close"), act: close },
    law: hasRows
      ? undefined
      : { title: t("stageWindow.law"), commit: describeCommit(law, wording) },
    lawSwitch,
    newLaw: window.taskLaw ? undefined : describeNewLaw(window.newLaw, t),
    file: files.current && describeOpenedFile(files.current, files.goBack, lawTelling),
    everything: {
      text: isEverythingUnfolded(unfolded, folds)
        ? t("stageWindow.foldAll")
        : t("stageWindow.unfoldAll"),
      act: () => toggleEverything(folds),
    },
    sections,
    folding: { isUnfolded: (id) => unfolded.has(id), toggle },
  };
}
