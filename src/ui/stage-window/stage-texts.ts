import { useEffect } from "react";
import { type Factory, isSameFactory } from "../../observation/contract.ts";
import type { LawText, OpenStage, StageLaws } from "../../observation/law-contract.ts";
import type { Stage } from "../../workshop/pipeline.ts";
import { useLastKnown } from "../last-known.ts";

/** Файлы с текстами, которые называет файл этапа. */
export function listLawFiles({ instructionsPath, checks, arbiter }: Stage): string[] {
  const criteria = checks.map(({ judgement }) => judgement?.criteriaPath);
  const files = [instructionsPath, ...criteria, arbiter?.rulesPath];
  return [...new Set(files.filter((file) => typeof file === "string"))];
}

/** Этап, окно которого открыто, и всё, что нужно, чтобы прочитать его тексты. */
type ShownStage = { factory: Factory; stage: string; commit: string; files: readonly string[] };

/** Пока окно открыто, приложение читает тексты его этапа. */
function useLawReading(
  { factory, stage, commit, files }: ShownStage,
  showStage: (stage: OpenStage | undefined) => void,
) {
  const { home, project, instanceName } = factory;
  const filesKey = JSON.stringify(files);
  useEffect(() => {
    const named: string[] = JSON.parse(filesKey);
    if (named.length === 0) return undefined;
    showStage({ factory: { home, project, instanceName }, stage, commit, files: named });
    return () => showStage(undefined);
  }, [home, project, instanceName, stage, commit, filesKey, showStage]);
}

/** Прочитанный текст по пути, которым его назвал файл этапа. Пока текст читается, его нет. */
export function useStageTexts(
  shown: ShownStage,
  laws: StageLaws | undefined,
  showStage: (stage: OpenStage | undefined) => void,
): (file: string) => LawText | undefined {
  useLawReading(shown, showStage);
  const isShown = ({ factory, stage, commit }: StageLaws[number]) =>
    stage === shown.stage && commit === shown.commit && isSameFactory(factory, shown.factory);
  const last = useLastKnown(laws?.find(isShown));
  const texts = last && isShown(last) ? last.texts : [];
  return (file) => texts.find((about) => about.file === file)?.text;
}
