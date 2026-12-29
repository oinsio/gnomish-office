import { useState } from "react";
import { type Factory, Knowledge } from "../../observation/contract.ts";
import type { LawFile } from "../../observation/law-contract.ts";
import { type NoAnswer, noAnswer, type OfficeRequests } from "../office-requests.ts";

/** Файлы, которые человек открыл по ссылкам, от первого к последнему. Виден последний. */
export type OpenedFiles = readonly string[];

export const noFiles: OpenedFiles = [];

/** Второй щелчок по той же ссылке ничего не меняет. Иначе «Назад» вернуло бы тот же файл. */
export const openFile = (files: OpenedFiles, path: string): OpenedFiles =>
  files.at(-1) === path ? files : [...files, path];

export const goBack = (files: OpenedFiles): OpenedFiles => files.slice(0, -1);

/** Что ответило приложение о файле. Ответа нет, пока файл читается. */
export type FileAnswer = LawFile | NoAnswer | undefined;

export const isUnanswered = (answer: LawFile | NoAnswer): answer is NoAnswer =>
  "outcome" in answer && answer.outcome === noAnswer;

/** Коммит не меняется, поэтому прочитанный файл второй раз просить незачем. А отказ мог быть случайным. */
const isRead = (answer: FileAnswer) =>
  answer !== undefined && !isUnanswered(answer) && answer.text.state === Knowledge.known;

// Requirement: ui/stage-window / Ссылка на файл в тексте закона
/** Файлы, открытые в окне этапа. Все они взяты из одного коммита. */
export function useOpenedFiles(
  factory: Factory,
  commit: string,
  readLawFile: OfficeRequests["readLawFile"],
) {
  const [files, setFiles] = useState(noFiles);
  const [answers, setAnswers] = useState<ReadonlyMap<string, FileAnswer>>(new Map());
  const keyOf = (path: string) => JSON.stringify([commit, path]);
  const remember = (path: string, answer: FileAnswer) =>
    setAnswers((before) => new Map(before).set(keyOf(path), answer));

  async function open(path: string) {
    setFiles((before) => openFile(before, path));
    if (isRead(answers.get(keyOf(path)))) return;
    remember(path, undefined);
    remember(path, await readLawFile({ factory, commit, path }));
  }

  const path = files.at(-1);
  return {
    current: path === undefined ? undefined : { path, answer: answers.get(keyOf(path)) },
    open: (next: string) => void open(next),
    goBack: () => setFiles(goBack),
    closeAll: () => setFiles(noFiles),
  };
}
