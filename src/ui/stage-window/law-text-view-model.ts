import type { TFunction } from "i18next";
import { Knowledge } from "../../observation/contract.ts";
import { type LawText, LawTrouble } from "../../observation/law-contract.ts";
import {
  createFormattedText,
  type FormattedText,
  findFileLink,
  type TextLink,
} from "../formatted-text/formatted-text-view-model.ts";

/** Кусок обычного текста. Путь к файлу в нём становится ссылкой. */
export type TextPiece = { start: number; text: string; link: TextLink | undefined };

/** Текст закона или слова о том, почему его ещё нет. */
export type LawTextModel =
  | { notes: string[] }
  /** Пока библиотека разметки загружается, на месте текста стоят слова `loadingText`. */
  | { formatted: FormattedText; loadingText: string }
  | { plain: TextPiece[] };

/** Как окно превращает текст файла в то, что видит человек. */
export type LawTelling = { t: TFunction; openFile: (path: string) => void };

/** Слово в обратных кавычках: `docs/rules.md`. Сами кавычки в него не входят. */
const quotedWord = /(?<=`)([^`\s]+)(?=`)/;

/** Делит текст на куски так, чтобы каждое слово в кавычках было отдельным куском. */
function splitText(text: string, findLink: (path: string) => TextLink | undefined): TextPiece[] {
  const pieces: TextPiece[] = [];
  let start = 0;
  for (const [place, piece] of text.split(quotedWord).entries()) {
    // Куски чередуются: на нечётных местах стоят слова из кавычек.
    const isQuoted = place % 2 === 1;
    pieces.push({ start, text: piece, link: isQuoted ? findLink(piece) : undefined });
    start += piece.length;
  }
  return pieces;
}

// Requirement: ui/stage-window / Текста закона нет
/** Причина словами. Вторая строка говорит, что именно случилось с Git. */
export function describeLawTrouble(path: string, trouble: LawTrouble, t: TFunction): string[] {
  switch (trouble.reason) {
    case LawTrouble.fileMissing:
    case LawTrouble.outsideLaw:
    case LawTrouble.notText:
    case LawTrouble.tooLarge:
      return [t(`stageWindow.trouble.${trouble.reason}`, { path })];
    case LawTrouble.gitFailed:
      return [t("stageWindow.trouble.git"), trouble.message].filter(Boolean);
    case LawTrouble.cloneNotChosen:
    case LawTrouble.noRepository:
    case LawTrouble.gitMissing:
    case LawTrouble.gitSilent:
      return [t("stageWindow.trouble.git"), t(`taskCard.trouble.${trouble.reason}`)];
  }
}

// Requirement: ui/stage-window / Пока закон читается
/** Что стоит на месте текста, пока он читается или если прочитать его не удалось. */
const explainAbsence = (
  path: string,
  text: Exclude<LawText, { state: typeof Knowledge.known }> | undefined,
  t: TFunction,
): LawTextModel => ({
  notes: text ? describeLawTrouble(path, text.trouble, t) : [t("stageWindow.reading")],
});

// Requirement: ui/stage-window / Тексты закона не вредят странице
/** Текст в разметке Markdown. */
export function describeLawText(
  path: string,
  text: LawText | undefined,
  { t, openFile }: LawTelling,
): LawTextModel {
  if (text?.state !== Knowledge.known) return explainAbsence(path, text, t);
  const files = { paths: text.paths, open: openFile };
  return {
    formatted: createFormattedText(text.text, files),
    loadingText: t("stageWindow.reading"),
  };
}

/** Текст, который показан знак в знак. */
export function describePlainText(
  path: string,
  text: LawText | undefined,
  { t, openFile }: LawTelling,
): LawTextModel {
  if (text?.state !== Knowledge.known) return explainAbsence(path, text, t);
  const files = { paths: text.paths, open: openFile };
  return { plain: splitText(text.text, (written) => findFileLink(written, files)) };
}
