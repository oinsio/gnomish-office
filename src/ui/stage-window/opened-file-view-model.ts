import {
  describeLawText,
  describePlainText,
  type LawTelling,
  type LawTextModel,
} from "./law-text-view-model.ts";
import { type FileAnswer, isUnanswered } from "./opened-files.ts";

/** Файл, который окно показывает вместо разделов. */
export type OpenedFileModel = {
  path: string;
  back: { text: string; act: () => void };
  /** Пометка у файла, который не входит в закон. */
  outsideLaw: string | undefined;
  text: LawTextModel;
};

/** Например: .claude/rules/tdd.md */
const markdownFile = /\.md$/i;

// Requirement: ui/stage-window / Ссылка на файл в тексте закона
// Requirement: ui/stage-window / Файл вне закона помечен
export function describeOpenedFile(
  { path, answer }: { path: string; answer: FileAnswer },
  goBack: () => void,
  telling: LawTelling,
): OpenedFileModel {
  const { t } = telling;
  const back = { text: t("stageWindow.back"), act: goBack };
  if (answer && isUnanswered(answer)) {
    const text = { notes: [t("stageWindow.trouble.noAnswer")], reading: "" };
    return { path, back, outsideLaw: undefined, text };
  }
  const describe = markdownFile.test(path) ? describeLawText : describePlainText;
  return {
    path,
    back,
    outsideLaw: answer && !answer.isLaw ? t("stageWindow.outsideLaw") : undefined,
    text: describe(path, answer?.text, telling),
  };
}
