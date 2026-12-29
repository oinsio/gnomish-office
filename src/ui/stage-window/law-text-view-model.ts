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
export type LawTextModel = {
  notes: string[];
  formatted?: FormattedText;
  plain?: TextPiece[];
  /** Что стоит на месте текста, пока он не показан. */
  reading: string;
};

/** Как окно превращает текст файла в то, что видит человек. */
export type LawTelling = { t: TFunction; openFile: (path: string) => void };

/** Путь в обратных кавычках. Сами кавычки в ссылку не входят. */
const quotedPath = /(?<=`)[^`\s]+(?=`)/g;

/** Делит текст на куски так, чтобы каждая ссылка была отдельным куском. */
function splitText(text: string, findLink: (path: string) => TextLink | undefined): TextPiece[] {
  const links = Array.from(text.matchAll(quotedPath), ({ 0: path, index }) => ({
    start: index,
    text: path,
    link: findLink(path),
  })).filter(({ link }) => link);
  const ends = [0, ...links.map(({ start, text: path }) => start + path.length)];
  const between = ends.map((start, place) => ({
    start,
    text: text.slice(start, links[place]?.start),
    link: undefined,
  }));
  return between.flatMap((piece, place) => [piece, links[place] ?? []].flat());
}

// Requirement: ui/stage-window / Текста закона нет
/** Причина словами. Вторая строка говорит, что именно случилось с Git. */
function describeTrouble(path: string, trouble: LawTrouble, t: TFunction): string[] {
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
// Requirement: ui/stage-window / Тексты закона не вредят странице
/** Текст в разметке Markdown. Если его нет, вместо него стоит причина. */
export function describeLawText(
  path: string,
  text: LawText | undefined,
  { t, openFile }: LawTelling,
): LawTextModel {
  const reading = t("stageWindow.reading");
  if (!text) return { notes: [reading], reading };
  if (text.state === Knowledge.unknown) {
    return { notes: describeTrouble(path, text.trouble, t), reading };
  }
  const files = { paths: text.paths, open: openFile };
  return { notes: [], formatted: createFormattedText(text.text, files), reading };
}

/** Текст, который показан знак в знак. Если его нет, вместо него стоит причина. */
export function describePlainText(
  path: string,
  text: LawText | undefined,
  telling: LawTelling,
): LawTextModel {
  if (text?.state !== Knowledge.known) return describeLawText(path, text, telling);
  const files = { paths: text.paths, open: telling.openFile };
  const plain = splitText(text.text, (written) => findFileLink(written, files));
  return { notes: [], plain, reading: telling.t("stageWindow.reading") };
}
